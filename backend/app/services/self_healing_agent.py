import hashlib
from typing import Any, Dict, List
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.models.models import (
    APIEndpoint,
    DatabaseSchema,
    GeneratedArtifact,
    Project,
    ProjectSpecification,
    TestRun,
    Workflow,
)
from app.services.domain_blueprint import build_structured_specification
from app.services.generators.api_generator import generate_api_specifications
from app.services.generators.backend_generator import generate_backend_bundle
from app.services.generators.frontend_generator import generate_frontend_bundle
from app.services.generators.schema_generator import generate_database_schema
from app.services.orchestrator import next_version_number, persist_full_generation
from app.services.testing_engine import run_project_tests
from app.services.workflow_engine import generate_workflow_from_spec, validate_workflow


def _failure_signature(test_results: List[Dict[str, Any]]) -> str:
    failing = sorted(
        f"{r.get('test_id')}:{r.get('message')}"
        for r in test_results
        if r.get("status") == "failed"
    )
    raw = "|".join(failing)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def run_self_healing_agent(
    project: Project,
    db: Session,
    apply_repairs: bool = True,
    max_attempts: int = 3,
    target_test_id: str = None,
) -> Dict[str, Any]:
    """
    Autonomous Self-Healing Code Agent:
    1. Runs tests to detect real structural, schema, API, UI, workflow, and AST syntax errors.
    2. Identifies root causes and generates targeted repair actions.
    3. Applies repairs safely and reruns tests.
    4. Prevents infinite repair loops via max_attempts + duplicate failure-signature detection.
    """
    max_attempts = max(1, min(3, max_attempts))
    repair_history: List[Dict[str, Any]] = []
    seen_signatures = set()
    loop_prevented = False
    stop_reason = ""

    def load_current_state():
        latest_spec = (
            db.query(ProjectSpecification)
            .filter(ProjectSpecification.project_id == project.id)
            .order_by(desc(ProjectSpecification.version))
            .first()
        )
        spec = (
            latest_spec.specification_json
            if latest_spec
            else build_structured_specification(project.description, project_name=project.project_name)
        )
        wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
        schema = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
        endpoints = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()
        artifacts = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).all()
        return spec, wf, schema, endpoints, artifacts

    spec, wf, schema, endpoints, artifacts = load_current_state()
    initial_report = run_project_tests(
        specification=spec,
        workflow=wf.workflow_json if wf else {},
        schema_data=schema.schema_json if schema else {},
        endpoints=[{"method": e.method, "endpoint": e.endpoint, "specification": e.specification_json} for e in endpoints],
        artifacts=[{"artifact_type": a.artifact_type, "artifact_name": a.artifact_name, "artifact_content": a.artifact_content} for a in artifacts],
        sandbox_data=project.sandbox_data or {},
    )

    issues = [r for r in initial_report["results"] if r["status"] in ("failed", "warning")]
    if target_test_id:
        issues = [r for r in issues if r["test_id"] == target_test_id]

    if not apply_repairs:
        return {
            "diagnostics": issues,
            "patch_summary": (
                f"Detected {len(issues)} issue(s). Self-Healing Agent is ready to repair targeted modules safely (max {max_attempts} iterations with loop guard)."
                if issues
                else "All checks passed; no repairs required."
            ),
            "patch_preview": {
                "actions": [
                    f"[{i['test_id']}] {i['suggested_fix']}" for i in issues if i.get("suggested_fix")
                ]
            },
            "initial_summary": initial_report["summary"],
        }

    current_report = initial_report
    attempts_executed = 0

    for attempt in range(1, max_attempts + 1):
        failing = [r for r in current_report["results"] if r["status"] == "failed"]
        if not failing:
            stop_reason = "All tests passed."
            break

        sig = _failure_signature(current_report["results"])
        if sig in seen_signatures:
            loop_prevented = True
            stop_reason = "Stopped to prevent an infinite repair loop (same failure signature persisted after repair)."
            break
        seen_signatures.add(sig)
        attempts_executed = attempt

        applied_actions: List[str] = []
        spec, wf, schema, endpoints, artifacts = load_current_state()
        spec = dict(spec)
        ver = next_version_number(project.id, db)

        failing_ids = {r["test_id"] for r in failing}

        # Targeted Repair 1: Database Primary Keys or Broken Foreign Keys
        if "DB-01" in failing_ids or "DB-02" in failing_ids:
            entities = list(spec.get("data_entities", []))
            table_names = {e["name"] for e in entities}
            for idx, ent in enumerate(entities):
                fields = list(ent.get("fields", []))
                if not any(f.get("primary_key") for f in fields):
                    fields.insert(0, {"name": "id", "type": "integer", "primary_key": True, "required": True})
                    applied_actions.append(f"Added primary key 'id' to '{ent['name']}'")
                cleaned_fields = []
                for f in fields:
                    fk = f.get("foreign_key")
                    if fk and "." in fk and fk.split(".", 1)[0] not in table_names:
                        f_copy = dict(f)
                        f_copy.pop("foreign_key", None)
                        cleaned_fields.append(f_copy)
                        applied_actions.append(f"Removed broken foreign key '{fk}' from '{ent['name']}.{f['name']}'")
                    else:
                        cleaned_fields.append(f)
                entities[idx] = {**ent, "fields": cleaned_fields}
            spec["data_entities"] = entities
            schema_bundle = generate_database_schema(spec)
            if schema:
                schema.schema_json = schema_bundle["schema_json"]
                schema.sql_ddl = schema_bundle["sql_ddl"]
                schema.migration_content = schema_bundle["migration_content"]
                schema.validation_status = schema_bundle["validation_status"]
            else:
                db.add(
                    DatabaseSchema(
                        project_id=project.id,
                        schema_json=schema_bundle["schema_json"],
                        sql_ddl=schema_bundle["sql_ddl"],
                        migration_content=schema_bundle["migration_content"],
                        validation_status=schema_bundle["validation_status"],
                    )
                )

        # Targeted Repair 2: Missing Auth or Entity API Endpoints
        if "API-01" in failing_ids or "API-02" in failing_ids:
            api_bundle = generate_api_specifications(spec)
            db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).delete()
            for ep in api_bundle["endpoints"]:
                db.add(
                    APIEndpoint(
                        project_id=project.id,
                        endpoint=ep["endpoint"],
                        method=ep["method"],
                        specification_json=ep["specification_json"],
                    )
                )
            applied_actions.append(f"Regenerated {len(api_bundle['endpoints'])} REST API endpoints")

        # Targeted Repair 3: Frontend ui_spec.json / Pages / Buttons / Forms
        if any(tid in failing_ids for tid in ("FE-01", "PAGE-01", "BTN-01", "FORM-01")):
            fe_bundle = generate_frontend_bundle(spec, design_preferences=project.design_preferences)
            db.query(GeneratedArtifact).filter(
                GeneratedArtifact.project_id == project.id,
                GeneratedArtifact.artifact_type.in_(["frontend_spec", "frontend_code"]),
            ).delete(synchronize_session=False)
            db.flush()
            for art in fe_bundle["artifacts"]:
                db.add(
                    GeneratedArtifact(
                        project_id=project.id,
                        artifact_type=art["artifact_type"],
                        artifact_name=art["artifact_name"],
                        artifact_content=art["artifact_content"],
                        version=ver,
                    )
                )
            applied_actions.append("Repaired frontend ui_spec.json, page routes, buttons, and form fields")

        # Targeted Repair 4: Backend Python AST Syntax Error
        if "CODE-01" in failing_ids:
            be_artifacts = generate_backend_bundle(spec)
            db.query(GeneratedArtifact).filter(
                GeneratedArtifact.project_id == project.id,
                GeneratedArtifact.artifact_type.in_(["backend_code", "test_code"]),
            ).delete(synchronize_session=False)
            db.flush()
            for art in be_artifacts:
                db.add(
                    GeneratedArtifact(
                        project_id=project.id,
                        artifact_type=art["artifact_type"],
                        artifact_name=art["artifact_name"],
                        artifact_content=art["artifact_content"],
                        version=ver,
                    )
                )
            applied_actions.append("Regenerated clean backend & test Python modules")

        # Targeted Repair 5: Workflow DAG Error
        if "WF-01" in failing_ids or "WF-02" in failing_ids:
            repaired_wf = generate_workflow_from_spec(spec)
            s_row = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
            eps_now = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()
            wf_rep = validate_workflow(
                repaired_wf,
                schema_data=s_row.schema_json if s_row else None,
                endpoints=[{"method": e.method, "endpoint": e.endpoint} for e in eps_now],
                auth_required=spec.get("auth_requirements", {}).get("enabled", True),
            )
            if wf:
                wf.workflow_json = repaired_wf
                wf.validation_status = wf_rep["status"]
                wf.validation_report = wf_rep
            else:
                db.add(
                    Workflow(
                        project_id=project.id,
                        workflow_json=repaired_wf,
                        validation_status=wf_rep["status"],
                        validation_report=wf_rep,
                    )
                )
            applied_actions.append("Repaired workflow DAG dependencies & auth guard")

        if not applied_actions:
            # Fallback full sync once if an unrecognized failure occurred
            persist_full_generation(project, spec, db, change_summary=f"Self-Healing Agent repair attempt {attempt}")
            applied_actions.append("Synchronized full project specification and artifacts")
        else:
            db.commit()

        # Re-run tests after this repair iteration
        spec, wf, schema, endpoints, artifacts = load_current_state()
        current_report = run_project_tests(
            specification=spec,
            workflow=wf.workflow_json if wf else {},
            schema_data=schema.schema_json if schema else {},
            endpoints=[{"method": e.method, "endpoint": e.endpoint, "specification": e.specification_json} for e in endpoints],
            artifacts=[{"artifact_type": a.artifact_type, "artifact_name": a.artifact_name, "artifact_content": a.artifact_content} for a in artifacts],
            sandbox_data=project.sandbox_data or {},
        )

        repair_history.append(
            {
                "attempt": attempt,
                "actions": applied_actions,
                "passed_after": current_report["summary"]["passed"],
                "failed_after": current_report["summary"]["failed"],
            }
        )

    if current_report["summary"]["failed"] > 0 and not loop_prevented and not stop_reason:
        loop_prevented = True
        stop_reason = f"Reached max repair attempts ({max_attempts}); manual review recommended for remaining issue(s)."

    summary = current_report["summary"]
    test_row = TestRun(
        project_id=project.id,
        summary_json=summary,
        results_json=current_report["results"],
        passed_count=summary["passed"],
        failed_count=summary["failed"],
        warning_count=summary["warnings"],
        coverage_percent=summary["coverage_percent"],
    )
    db.add(test_row)
    if project.status != "Published" or summary["failed"] > 0:
        project.status = "Testing" if summary["failed"] > 0 else "Ready for Preview"
    db.commit()
    db.refresh(test_row)

    return {
        "patched": attempts_executed > 0,
        "attempts_executed": attempts_executed,
        "max_attempts": max_attempts,
        "loop_prevented": loop_prevented,
        "stop_reason": stop_reason or "All checks verified.",
        "repair_history": repair_history,
        "test_run": {
            "id": test_row.id,
            "summary": summary,
            "results": current_report["results"],
            "generated_test_cases": current_report.get("generated_test_cases", []),
            "created_at": test_row.created_at.isoformat(),
        },
    }
