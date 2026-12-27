from typing import Any, Dict, List
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.models.models import (
    APIEndpoint,
    DatabaseSchema,
    GeneratedArtifact,
    Project,
    ProjectSpecification,
    ProjectVersion,
    Workflow,
)
from app.services.generators.api_generator import generate_api_specifications
from app.services.generators.backend_generator import generate_backend_bundle
from app.services.generators.frontend_generator import generate_frontend_bundle
from app.services.generators.schema_generator import generate_database_schema
from app.services.health_analyzer import compute_health_and_intelligence
from app.services.workflow_engine import generate_workflow_from_spec, validate_workflow


def next_version_number(project_id: int, db: Session) -> int:
    latest = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.project_id == project_id)
        .order_by(desc(ProjectVersion.version_number))
        .first()
    )
    return (latest.version_number + 1) if latest else 1


def persist_full_generation(
    project: Project,
    specification: Dict[str, Any],
    db: Session,
    workflow_override: Dict[str, Any] = None,
    change_summary: str = "Initial full-stack AI application generation",
) -> Dict[str, Any]:
    """Persist spec, workflow, schema, APIs, frontend/backend artifacts, version snapshot, and health score."""
    version_num = next_version_number(project.id, db)

    # 1. Specification
    spec_row = ProjectSpecification(
        project_id=project.id,
        specification_json=specification,
        version=version_num,
    )
    db.add(spec_row)

    # 2. Database Schema
    schema_bundle = generate_database_schema(specification)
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

    # 3. API Endpoints
    api_bundle = generate_api_specifications(specification)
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

    # 4. Workflow & Validation
    wf_data = workflow_override or generate_workflow_from_spec(specification)
    wf_report = validate_workflow(
        wf_data,
        schema_data=schema_bundle["schema_json"],
        endpoints=api_bundle["endpoints"],
        auth_required=specification.get("auth_requirements", {}).get("enabled", True),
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

    # 5. Frontend & Backend Artifacts
    fe_bundle = generate_frontend_bundle(specification, design_preferences=project.design_preferences)
    be_artifacts = generate_backend_bundle(specification)
    all_artifacts: List[Dict[str, str]] = fe_bundle["artifacts"] + be_artifacts

    db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).delete()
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

    # 6. Seed Interactive Sandbox Data if empty
    sandbox = dict(project.sandbox_data or {})
    for ent_name, rows in (specification.get("sample_records") or {}).items():
        if ent_name not in sandbox:
            sandbox[ent_name] = rows
    # Ensure every domain entity has at least an empty list in sandbox
    for ent in specification.get("data_entities", []):
        if ent["name"] != "users" and ent["name"] not in sandbox:
            sandbox[ent["name"]] = []
    project.sandbox_data = sandbox

    # 7. Health Score
    intel = compute_health_and_intelligence(
        specification=specification,
        workflow=wf_data,
        workflow_validation=wf_report,
        schema_data=schema_bundle["schema_json"],
        endpoints=api_bundle["endpoints"],
        artifacts=all_artifacts,
    )
    project.health_score = intel["health_score"]
    project.status = "Ready for Preview"

    # 8. Save Version Snapshot for Rollback
    db.add(
        ProjectVersion(
            project_id=project.id,
            version_number=version_num,
            change_summary=change_summary,
            snapshot_json={
                "specification": specification,
                "workflow": wf_data,
                "design_preferences": project.design_preferences,
            },
        )
    )

    db.commit()
    return {
        "version": version_num,
        "health_score": project.health_score,
        "workflow_validation": wf_report,
        "artifacts_count": len(all_artifacts),
        "endpoints_count": len(api_bundle["endpoints"]),
    }


def apply_targeted_modification(
    project: Project,
    specification: Dict[str, Any],
    plan: Dict[str, Any],
    db: Session,
    change_summary: str,
) -> Dict[str, Any]:
    """
    Apply targeted edits to ONLY the layers affected by the natural-language change plan,
    preserving untouched backend/database/workflow artifacts and existing sandbox data.
    """
    action_types = {a.get("type") for a in plan.get("actions", [])}
    frontend_only_types = {"update_design", "set_app_name", "set_hero_title", "set_tagline", "add_custom_section", "add_feature_note", "enable_search"}

    needs_schema_or_backend = bool(action_types - frontend_only_types)
    existing_schema = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    existing_wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
    existing_eps = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()
    existing_arts = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).all()

    # If the project hasn't been generated yet or needs DB/API/Role/Page changes, run synchronized generation
    if not existing_arts or not existing_schema or needs_schema_or_backend:
        res = persist_full_generation(
            project,
            specification,
            db,
            workflow_override=existing_wf.workflow_json if (existing_wf and not (action_types & {"add_entity", "add_role_page", "add_notifications"})) else None,
            change_summary=change_summary,
        )
        res["targeted_layers"] = ["specification", "frontend", "backend", "database", "apis"]
        res["preserved_layers"] = ["sandbox_data"]
        return res

    # Frontend-only / Branding / Design targeted update (preserves backend_code, database_schemas, api_endpoints, workflows)
    version_num = next_version_number(project.id, db)
    db.add(ProjectSpecification(project_id=project.id, specification_json=specification, version=version_num))

    fe_bundle = generate_frontend_bundle(specification, design_preferences=project.design_preferences)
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
                version=version_num,
            )
        )

    db.flush()
    all_arts = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).all()
    intel = compute_health_and_intelligence(
        specification=specification,
        workflow=existing_wf.workflow_json if existing_wf else {},
        workflow_validation=existing_wf.validation_report if existing_wf else {},
        schema_data=existing_schema.schema_json if existing_schema else {},
        endpoints=[{"method": e.method, "endpoint": e.endpoint, "specification": e.specification_json} for e in existing_eps],
        artifacts=[{"artifact_type": a.artifact_type, "artifact_name": a.artifact_name, "artifact_content": a.artifact_content} for a in all_arts],
    )
    project.health_score = intel["health_score"]

    db.add(
        ProjectVersion(
            project_id=project.id,
            version_number=version_num,
            change_summary=change_summary,
            snapshot_json={
                "specification": specification,
                "workflow": existing_wf.workflow_json if existing_wf else {},
                "design_preferences": project.design_preferences,
            },
        )
    )
    db.commit()

    return {
        "version": version_num,
        "health_score": project.health_score,
        "workflow_validation": existing_wf.validation_report if existing_wf else {},
        "artifacts_count": len(all_arts),
        "endpoints_count": len(existing_eps),
        "targeted_layers": ["specification", "frontend_spec", "frontend_code"],
        "preserved_layers": ["database_schema", "api_endpoints", "backend_code", "workflow", "sandbox_data"],
    }


def compare_project_versions(v1: ProjectVersion, v2: ProjectVersion) -> Dict[str, Any]:
    """Produce a structured diff between two ProjectVersion snapshots."""
    s1 = (v1.snapshot_json or {}).get("specification", {})
    s2 = (v2.snapshot_json or {}).get("specification", {})
    d1 = (v1.snapshot_json or {}).get("design_preferences", {})
    d2 = (v2.snapshot_json or {}).get("design_preferences", {})

    pages1 = {p.get("route"): p.get("name") for p in s1.get("pages", [])}
    pages2 = {p.get("route"): p.get("name") for p in s2.get("pages", [])}

    ents1 = {e.get("name"): [f.get("name") for f in e.get("fields", [])] for e in s1.get("data_entities", [])}
    ents2 = {e.get("name"): [f.get("name") for f in e.get("fields", [])] for e in s2.get("data_entities", [])}

    feats1 = set(s1.get("core_features", []))
    feats2 = set(s2.get("core_features", []))

    design_diffs = {
        k: {"from": d1.get(k), "to": d2.get(k)}
        for k in set(d1.keys()) | set(d2.keys())
        if d1.get(k) != d2.get(k)
    }

    return {
        "from_version": v1.version_number,
        "to_version": v2.version_number,
        "app_name": {"from": s1.get("app_name"), "to": s2.get("app_name")},
        "pages_added": [f"{pages2[r]} ({r})" for r in pages2 if r not in pages1],
        "pages_removed": [f"{pages1[r]} ({r})" for r in pages1 if r not in pages2],
        "entities_added": [e for e in ents2 if e not in ents1],
        "entities_removed": [e for e in ents1 if e not in ents2],
        "features_added": sorted(feats2 - feats1),
        "features_removed": sorted(feats1 - feats2),
        "design_changes": design_diffs,
    }
