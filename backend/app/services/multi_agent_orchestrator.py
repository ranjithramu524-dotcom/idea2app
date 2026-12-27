import asyncio
import time
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.models.models import (
    APIEndpoint,
    AgentRun,
    DatabaseSchema,
    GeneratedArtifact,
    Integration,
    Project,
    ProjectSpecification,
    ProjectVersion,
    TestRun,
    Workflow,
)
from app.services.domain_blueprint import build_structured_specification
from app.services.generators.api_generator import generate_api_specifications
from app.services.generators.backend_generator import generate_backend_bundle
from app.services.generators.frontend_generator import generate_frontend_bundle
from app.services.generators.schema_generator import generate_database_schema
from app.services.health_analyzer import compute_health_and_intelligence
from app.services.orchestrator import next_version_number
from app.services.security_audit import run_security_audit
from app.services.self_healing_agent import run_self_healing_agent
from app.services.testing_engine import run_project_tests
from app.services.workflow_engine import generate_workflow_from_spec, validate_workflow


def _compute_idea_completeness(prompt: str, spec: Dict[str, Any], has_screenshot: bool) -> int:
    score = 30
    if len(prompt.strip()) >= 40:
        score += 15
    if len(spec.get("user_roles", [])) >= 2:
        score += 15
    if len(spec.get("data_entities", [])) >= 3:
        score += 15
    if len(spec.get("pages", [])) >= 4:
        score += 15
    if has_screenshot or spec.get("has_file_upload") or spec.get("external_apis_enabled"):
        score += 10
    return min(100, score)


def _recommend_tech_stack(spec: Dict[str, Any], requested_stack: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    req = requested_stack or {}
    return {
        "frontend": req.get("frontend") or "Next.js 14 (React + TypeScript + Tailwind CSS)",
        "backend": req.get("backend") or "Python FastAPI + SQLAlchemy + Pydantic",
        "database": req.get("database") or spec.get("database_preference", "PostgreSQL"),
        "auth": "JWT Bearer + bcrypt + RBAC",
        "rationale": f"Selected modular Next.js + FastAPI + {spec.get('database_preference', 'PostgreSQL')} for {len(spec.get('data_entities', []))} relational entities and {len(spec.get('user_roles', []))} user roles.",
    }


def _run_code_review_agent(
    artifacts: List[Dict[str, str]],
    security_report: Dict[str, Any],
) -> Dict[str, Any]:
    """Inspect generated code artifacts for maintainability, duplication, and security."""
    findings: List[Dict[str, str]] = []
    total_lines = 0
    for art in artifacts:
        content = art.get("artifact_content", "")
        total_lines += len(content.splitlines())
        if "TODO" in content or "FIXME" in content:
            findings.append(
                {
                    "file": art["artifact_name"],
                    "severity": "low",
                    "message": "Contains placeholder marker; verify implementation.",
                }
            )

    sec_failed = security_report.get("failed_count", 0)
    for sf in security_report.get("findings", []):
        if sf.get("status") != "passed":
            findings.append(
                {
                    "file": "security_audit",
                    "severity": sf.get("severity", "medium"),
                    "message": sf.get("detail", ""),
                }
            )

    maintainability = max(60, 100 - len(findings) * 8 - sec_failed * 15)
    return {
        "files_reviewed": len(artifacts),
        "total_lines_reviewed": total_lines,
        "security_score": security_report.get("security_score", 100),
        "maintainability_score": maintainability,
        "issues_found": len(findings),
        "findings": findings,
        "verdict": "Approved" if sec_failed == 0 else "Changes Requested",
    }


async def run_multi_agent_pipeline(
    project: Project,
    prompt: str,
    db: Session,
    vision_analysis: Optional[Dict[str, Any]] = None,
    specification_override: Optional[Dict[str, Any]] = None,
    workflow_override: Optional[Dict[str, Any]] = None,
    tech_stack_override: Optional[Dict[str, Any]] = None,
    execution_mode: str = "multimodal",
) -> Dict[str, Any]:
    """
    Execute the 9-Agent Multi-Agent Software Engineering Pipeline:
    1. Product Planner Agent
    2. UI/UX Architect Agent
    3. Software Architect Agent
    4. Database Architect Agent
    5. Frontend Developer Agent  (runs in parallel with Backend Developer Agent)
    6. Backend Developer Agent   (runs in parallel with Frontend Developer Agent)
    7. QA Testing Agent
    8. Code Review Agent
    9. Self-Healing Agent (if QA detects repairable failures)
    """
    agent_logs: List[Dict[str, Any]] = []

    def record_agent(
        agent_id: str,
        name: str,
        role: str,
        depends_on: List[str],
        parallel_group: Optional[str],
        started_at: float,
        summary: str,
        output_preview: Dict[str, Any],
        status: str = "completed",
    ):
        agent_logs.append(
            {
                "agent_id": agent_id,
                "name": name,
                "role": role,
                "status": status,
                "depends_on": depends_on,
                "parallel_group": parallel_group,
                "duration_ms": max(1, int((time.perf_counter() - started_at) * 1000)),
                "summary": summary,
                "output_preview": output_preview,
            }
        )

    # AGENT 1: Product Planner Agent
    t0 = time.perf_counter()
    spec = specification_override or build_structured_specification(
        prompt=prompt,
        app_type=project.app_type,
        design_preferences=project.design_preferences,
        database_preference=project.database_preference,
        auth_requirements=project.auth_config,
        external_apis_needed=project.external_apis_enabled,
        project_name=project.project_name,
    )
    completeness_score = _compute_idea_completeness(prompt, spec, bool(vision_analysis))
    acceptance_criteria = [
        f"Users can authenticate as {', '.join(r['label'] for r in spec.get('user_roles', []))}",
        f"All {len(spec.get('pages', []))} application pages render cleanly across desktop, tablet, and mobile",
        f"All {len(spec.get('data_entities', []))} entities persist with schema validation",
    ]
    spec["acceptance_criteria"] = acceptance_criteria
    record_agent(
        "product_planner",
        "Product Planner Agent",
        "Requirements & Acceptance Criteria",
        [],
        None,
        t0,
        f"Extracted {len(spec.get('core_features', []))} features, {len(spec.get('user_roles', []))} roles, and {len(acceptance_criteria)} acceptance criteria.",
        {"completeness_score": completeness_score, "roles": [r["label"] for r in spec.get("user_roles", [])]},
    )

    # AGENT 2: UI/UX Architect Agent
    t0 = time.perf_counter()
    merged_design = dict(project.design_preferences or {})
    if vision_analysis:
        vp = vision_analysis.get("color_palette", {})
        merged_design.update(
            {
                "theme": vp.get("theme", merged_design.get("theme", "aurora-glass")),
                "accent_color": vp.get("accent_color", merged_design.get("accent_color", "#8b5cf6")),
                "secondary_color": vp.get("secondary_color", merged_design.get("secondary_color", "#06b6d4")),
                "card_style": vp.get("card_style", merged_design.get("card_style", "glassmorphism")),
                "layout": vision_analysis.get("layout_type", merged_design.get("layout", "sidebar-dashboard")),
            }
        )
    project.design_preferences = merged_design
    spec["design_preferences"] = merged_design
    design_suggestions = [
        "Use high-contrast accent buttons for primary CRUD actions",
        "Maintain responsive grid breakpoints across mobile, tablet, and desktop",
    ]
    if merged_design.get("layout") == "bento-grid":
        design_suggestions.append("Highlight primary entity KPI in an expanded 2-column Bento card")
    record_agent(
        "ui_ux_architect",
        "UI/UX Architect Agent",
        "Visual Layout & Design System",
        ["product_planner"],
        None,
        t0,
        f"Designed {len(spec.get('pages', []))} responsive pages using '{merged_design.get('theme', 'aurora-glass')}' theme and '{merged_design.get('layout', 'sidebar-dashboard')}' layout.",
        {"theme": merged_design.get("theme"), "layout": merged_design.get("layout"), "suggestions": design_suggestions},
    )

    # AGENT 3: Software Architect Agent
    t0 = time.perf_counter()
    stack = _recommend_tech_stack(spec, tech_stack_override or project.tech_stack)
    project.tech_stack = stack
    api_bundle = generate_api_specifications(spec)
    wf_data = workflow_override or generate_workflow_from_spec(spec)
    record_agent(
        "software_architect",
        "Software Architect Agent",
        "System Architecture & API Contracts",
        ["product_planner", "ui_ux_architect"],
        None,
        t0,
        f"Defined {len(api_bundle['endpoints'])} REST contracts and {len(wf_data.get('nodes', []))} workflow nodes.",
        {"tech_stack": stack, "endpoint_count": len(api_bundle["endpoints"])},
    )

    # AGENT 4: Database Architect Agent
    t0 = time.perf_counter()
    schema_bundle = generate_database_schema(spec)
    wf_report = validate_workflow(
        wf_data,
        schema_data=schema_bundle["schema_json"],
        endpoints=api_bundle["endpoints"],
        auth_required=spec.get("auth_requirements", {}).get("enabled", True),
    )
    record_agent(
        "database_architect",
        "Database Architect Agent",
        "Relational Schema, Indexes & Migrations",
        ["software_architect"],
        None,
        t0,
        f"Designed {len(schema_bundle['schema_json']['entities'])} tables, {len(schema_bundle['schema_json']['relationships'])} foreign-key relations, and Alembic migrations.",
        {"validation_status": schema_bundle["validation_status"], "tables": [e["name"] for e in schema_bundle["schema_json"]["entities"]]},
    )

    # AGENTS 5 & 6: Frontend Developer Agent & Backend Developer Agent (Parallel Execution)
    async def run_frontend_dev():
        ts = time.perf_counter()
        bundle = generate_frontend_bundle(spec, design_preferences=project.design_preferences)
        return bundle, ts

    async def run_backend_dev():
        ts = time.perf_counter()
        arts = generate_backend_bundle(spec)
        return arts, ts

    (fe_bundle, fe_ts), (be_artifacts, be_ts) = await asyncio.gather(run_frontend_dev(), run_backend_dev())

    record_agent(
        "frontend_developer",
        "Frontend Developer Agent",
        "Next.js UI & Controlled Component Registry",
        ["ui_ux_architect", "software_architect"],
        "code_generation",
        fe_ts,
        f"Generated {len(fe_bundle['artifacts'])} frontend artifacts including controlled ui_spec.json.",
        {"files": [a["artifact_name"] for a in fe_bundle["artifacts"]]},
    )
    record_agent(
        "backend_developer",
        "Backend Developer Agent",
        "FastAPI Routes, Auth, Validation & Tests",
        ["software_architect", "database_architect"],
        "code_generation",
        be_ts,
        f"Generated {len(be_artifacts)} modular FastAPI backend & test artifacts.",
        {"files": [a["artifact_name"] for a in be_artifacts]},
    )

    # Persist artifacts, schema, workflow, endpoints, sandbox seed, version snapshot
    version_num = next_version_number(project.id, db)
    db.add(ProjectSpecification(project_id=project.id, specification_json=spec, version=version_num))

    existing_schema = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    if existing_schema:
        existing_schema.schema_json = schema_bundle["schema_json"]
        existing_schema.migration_content = schema_bundle["migration_content"]
        existing_schema.sql_ddl = schema_bundle["sql_ddl"]
        existing_schema.validation_status = schema_bundle["validation_status"]
    else:
        db.add(
            DatabaseSchema(
                project_id=project.id,
                schema_json=schema_bundle["schema_json"],
                migration_content=schema_bundle["migration_content"],
                sql_ddl=schema_bundle["sql_ddl"],
                validation_status=schema_bundle["validation_status"],
            )
        )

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

    existing_wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
    if existing_wf:
        existing_wf.workflow_json = wf_data
        existing_wf.validation_status = wf_report["status"]
        existing_wf.validation_report = wf_report
    else:
        db.add(
            Workflow(
                project_id=project.id,
                workflow_json=wf_data,
                validation_status=wf_report["status"],
                validation_report=wf_report,
            )
        )

    all_artifacts: List[Dict[str, str]] = fe_bundle["artifacts"] + be_artifacts
    db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).delete()
    db.flush()
    for art in all_artifacts:
        db.add(
            GeneratedArtifact(
                project_id=project.id,
                artifact_type=art["artifact_type"],
                artifact_name=art["artifact_name"],
                artifact_content=art["artifact_content"],
                version=version_num,
            )
        )

    sandbox = dict(project.sandbox_data or {})
    for ent_name, rows in (spec.get("sample_records") or {}).items():
        if ent_name not in sandbox:
            sandbox[ent_name] = rows
    for ent in spec.get("data_entities", []):
        if ent["name"] != "users" and ent["name"] not in sandbox:
            sandbox[ent["name"]] = []
    project.sandbox_data = sandbox

    # AGENT 7: QA Testing Agent
    t0 = time.perf_counter()
    test_report = run_project_tests(
        specification=spec,
        workflow=wf_data,
        schema_data=schema_bundle["schema_json"],
        endpoints=api_bundle["endpoints"],
        artifacts=all_artifacts,
        sandbox_data=project.sandbox_data,
    )
    summary = test_report["summary"]
    test_row = TestRun(
        project_id=project.id,
        summary_json=summary,
        results_json=test_report["results"],
        passed_count=summary["passed"],
        failed_count=summary["failed"],
        warning_count=summary["warnings"],
        coverage_percent=summary["coverage_percent"],
    )
    db.add(test_row)
    record_agent(
        "qa_testing",
        "QA Testing Agent",
        "Automated Verification & AST Checks",
        ["frontend_developer", "backend_developer"],
        None,
        t0,
        f"Executed {summary['total']} verification checks ({summary['passed']} passed, {summary['failed']} failed, {summary['coverage_percent']}% coverage).",
        summary,
        status="completed" if summary["failed"] == 0 else "warning",
    )

    # AGENT 8: Code Review Agent
    t0 = time.perf_counter()
    integrations = db.query(Integration).filter(Integration.project_id == project.id).all()
    sec_report = run_security_audit(
        specification=spec,
        schema_data=schema_bundle["schema_json"],
        endpoints=api_bundle["endpoints"],
        artifacts=all_artifacts,
        integrations=[
            {"provider": i.provider, "display_name": i.display_name, "is_enabled": i.is_enabled, "has_secrets": bool(i.encrypted_secrets)}
            for i in integrations
        ],
    )
    code_review = _run_code_review_agent(all_artifacts, sec_report)
    record_agent(
        "code_review",
        "Code Review Agent",
        "Maintainability, Duplication & Security Audit",
        ["frontend_developer", "backend_developer"],
        None,
        t0,
        f"Reviewed {code_review['files_reviewed']} files ({code_review['total_lines_reviewed']} lines). Security: {code_review['security_score']}/100, Maintainability: {code_review['maintainability_score']}/100.",
        code_review,
    )

    # AGENT 9: Self-Healing Agent
    t0 = time.perf_counter()
    db.flush()
    if summary["failed"] > 0:
        heal_res = run_self_healing_agent(project, db, apply_repairs=True, max_attempts=3)
        heal_summary = heal_res["stop_reason"]
        heal_preview = {"attempts": heal_res["attempts_executed"], "loop_prevented": heal_res["loop_prevented"]}
    else:
        heal_summary = "No failures detected by QA Testing Agent; standby repair guard ready."
        heal_preview = {"attempts": 0, "loop_prevented": False}

    record_agent(
        "self_healing",
        "Self-Healing Agent",
        "Autonomous Repair & Loop Prevention",
        ["qa_testing", "code_review"],
        None,
        t0,
        heal_summary,
        heal_preview,
    )

    # Quality & Health Scores (measurable, never arbitrary)
    intel = compute_health_and_intelligence(
        specification=spec,
        workflow=wf_data,
        workflow_validation=wf_report,
        schema_data=schema_bundle["schema_json"],
        endpoints=api_bundle["endpoints"],
        artifacts=all_artifacts,
        latest_test={"failed_count": summary["failed"], "passed_count": summary["passed"]},
    )
    quality_score = round(
        (intel["health_score"] * 0.4)
        + (summary["coverage_percent"] * 0.3)
        + (code_review["security_score"] * 0.15)
        + (code_review["maintainability_score"] * 0.15)
    )
    project.health_score = intel["health_score"]
    project.generation_mode = execution_mode
    if project.status != "Published":
        project.status = "Ready for Preview"

    db.add(
        ProjectVersion(
            project_id=project.id,
            version_number=version_num,
            change_summary=f"Multi-Agent Build ({execution_mode} mode)",
            snapshot_json={
                "specification": spec,
                "workflow": wf_data,
                "design_preferences": project.design_preferences,
            },
        )
    )

    agent_run = AgentRun(
        project_id=project.id,
        execution_mode=execution_mode,
        status="completed",
        agents_json=agent_logs,
        code_review_json=code_review,
        completeness_score=completeness_score,
        quality_score=quality_score,
    )
    db.add(agent_run)
    db.commit()
    db.refresh(agent_run)

    return {
        "agent_run_id": agent_run.id,
        "version": version_num,
        "execution_mode": execution_mode,
        "completeness_score": completeness_score,
        "quality_score": quality_score,
        "health_score": project.health_score,
        "agents": agent_logs,
        "code_review": code_review,
        "test_summary": summary,
        "tech_stack": stack,
    }
