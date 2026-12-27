from datetime import datetime, timezone
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import enforce_rate_limit, get_current_user, sanitize_text
from app.models.models import (
    APIEndpoint,
    DatabaseSchema,
    GeneratedArtifact,
    Integration,
    ProjectSpecification,
    TestRun,
    User,
    Workflow,
)
from app.routers.projects import get_owned_project
from app.schemas.ai import DebugPatchRequest, PreviewActionRequest
from app.services.quality_inspector import build_quality_report
from app.services.security_audit import run_security_audit
from app.services.self_healing_agent import run_self_healing_agent
from app.services.testing_engine import run_project_tests

router = APIRouter(tags=["Preview & Testing"], dependencies=[Depends(enforce_rate_limit)])


@router.post("/api/projects/{project_id}/preview")
def execute_preview_action(
    project_id: int,
    payload: PreviewActionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Controlled sandbox runtime for the Live Application Preview Studio.
    Executes CRUD, auth simulation, and upload metadata actions safely inside project.sandbox_data
    without executing any untrusted generated code on the host server.
    """
    project = get_owned_project(project_id, current_user, db)
    sandbox = dict(project.sandbox_data or {})
    action = payload.action_type.lower()
    entity = payload.entity

    if action == "login":
        email = str(payload.payload.get("email", "")).strip()
        role = str(payload.payload.get("role", "admin")).strip()
        if not email:
            raise HTTPException(status_code=422, detail="Email is required to test sign-in.")
        return {
            "status": "authenticated",
            "session": {
                "email": email,
                "role": role,
                "name": email.split("@")[0].title(),
                "token_preview": "sandbox.jwt.session",
            },
        }

    if action == "register":
        email = str(payload.payload.get("email", "")).strip()
        name = str(payload.payload.get("name", "")).strip()
        role = str(payload.payload.get("role", "user")).strip()
        if not email or not name:
            raise HTTPException(status_code=422, detail="Name and email are required.")
        return {
            "status": "registered",
            "session": {"email": email, "role": role, "name": sanitize_text(name), "token_preview": "sandbox.jwt.session"},
        }

    if action == "upload":
        filename = sanitize_text(str(payload.payload.get("filename", "document.pdf")))
        uploads = list(sandbox.get("_uploads", []))
        entry = {
            "id": len(uploads) + 1,
            "filename": filename,
            "size": payload.payload.get("size", "142 KB"),
            "uploaded_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
            "url": f"/sandbox-files/{filename}",
        }
        uploads.append(entry)
        sandbox["_uploads"] = uploads
        project.sandbox_data = sandbox
        db.commit()
        return {"status": "uploaded", "file": entry, "uploads": uploads}

    if not entity:
        return {"status": "ok", "sandbox_data": sandbox}

    rows: List[Dict[str, Any]] = list(sandbox.get(entity, []))

    if action == "query":
        return {"entity": entity, "items": rows, "total": len(rows)}

    if action == "create":
        next_id = max([int(r.get("id", 0)) for r in rows if str(r.get("id", "")).isdigit()], default=0) + 1
        clean_row: Dict[str, Any] = {"id": next_id}
        for k, v in payload.payload.items():
            clean_row[k] = sanitize_text(v) if isinstance(v, str) else v
        rows.insert(0, clean_row)
        sandbox[entity] = rows
        project.sandbox_data = sandbox
        db.commit()
        return {"status": "created", "record": clean_row, "items": rows}

    if action == "update":
        updated = None
        for idx, r in enumerate(rows):
            if str(r.get("id")) == str(payload.record_id):
                new_r = dict(r)
                for k, v in payload.payload.items():
                    new_r[k] = sanitize_text(v) if isinstance(v, str) else v
                rows[idx] = new_r
                updated = new_r
                break
        if not updated:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sandbox record not found.")
        sandbox[entity] = rows
        project.sandbox_data = sandbox
        db.commit()
        return {"status": "updated", "record": updated, "items": rows}

    if action == "delete":
        new_rows = [r for r in rows if str(r.get("id")) != str(payload.record_id)]
        if len(new_rows) == len(rows):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sandbox record not found.")
        sandbox[entity] = new_rows
        project.sandbox_data = sandbox
        db.commit()
        return {"status": "deleted", "items": new_rows}

    raise HTTPException(status_code=400, detail=f"Unsupported preview action '{action}'.")


@router.post("/api/projects/{project_id}/test")
def run_tests_endpoint(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    latest_spec = (
        db.query(ProjectSpecification)
        .filter(ProjectSpecification.project_id == project.id)
        .order_by(desc(ProjectSpecification.version))
        .first()
    )
    wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
    schema = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    endpoints = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()
    artifacts = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).all()

    report = run_project_tests(
        specification=latest_spec.specification_json if latest_spec else {},
        workflow=wf.workflow_json if wf else {},
        schema_data=schema.schema_json if schema else {},
        endpoints=[{"method": e.method, "endpoint": e.endpoint, "specification": e.specification_json} for e in endpoints],
        artifacts=[
            {
                "artifact_type": a.artifact_type,
                "artifact_name": a.artifact_name,
                "artifact_content": a.artifact_content,
            }
            for a in artifacts
        ],
        sandbox_data=project.sandbox_data or {},
    )

    summary = report["summary"]
    test_row = TestRun(
        project_id=project.id,
        summary_json=summary,
        results_json=report["results"],
        passed_count=summary["passed"],
        failed_count=summary["failed"],
        warning_count=summary["warnings"],
        coverage_percent=summary["coverage_percent"],
    )
    db.add(test_row)
    if project.status not in ("Published",):
        project.status = "Testing" if summary["failed"] > 0 else "Ready for Preview"
    db.commit()
    db.refresh(test_row)

    return {
        "id": test_row.id,
        "summary": summary,
        "generated_test_cases": report.get("generated_test_cases", []),
        "results": report["results"],
        "created_at": test_row.created_at.isoformat(),
    }


@router.get("/api/projects/{project_id}/test-results")
def get_test_results(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    rows = db.query(TestRun).filter(TestRun.project_id == project.id).order_by(desc(TestRun.id)).limit(10).all()
    return [
        {
            "id": r.id,
            "summary": r.summary_json,
            "results": r.results_json,
            "passed_count": r.passed_count,
            "failed_count": r.failed_count,
            "warning_count": r.warning_count,
            "coverage_percent": r.coverage_percent,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/api/projects/{project_id}/debug")
@router.post("/api/projects/{project_id}/self-heal")
def ai_debug_and_patch(
    project_id: int,
    payload: DebugPatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    return run_self_healing_agent(
        project=project,
        db=db,
        apply_repairs=payload.apply_patch,
        max_attempts=3,
        target_test_id=payload.test_id,
    )


@router.get("/api/projects/{project_id}/security-audit")
def project_security_audit(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    latest_spec = (
        db.query(ProjectSpecification)
        .filter(ProjectSpecification.project_id == project.id)
        .order_by(desc(ProjectSpecification.version))
        .first()
    )
    schema = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    endpoints = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()
    artifacts = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).all()
    integrations = db.query(Integration).filter(Integration.project_id == project.id).all()

    return run_security_audit(
        specification=latest_spec.specification_json if latest_spec else {},
        schema_data=schema.schema_json if schema else {},
        endpoints=[{"method": e.method, "endpoint": e.endpoint, "specification": e.specification_json} for e in endpoints],
        artifacts=[
            {
                "artifact_type": a.artifact_type,
                "artifact_name": a.artifact_name,
                "artifact_content": a.artifact_content,
            }
            for a in artifacts
        ],
        integrations=[
            {
                "provider": i.provider,
                "display_name": i.display_name,
                "is_enabled": i.is_enabled,
                "has_secrets": bool(i.encrypted_secrets),
            }
            for i in integrations
        ],
    )


@router.get("/api/projects/{project_id}/quality")
def project_quality_report(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    latest_spec = (
        db.query(ProjectSpecification)
        .filter(ProjectSpecification.project_id == project.id)
        .order_by(desc(ProjectSpecification.version))
        .first()
    )
    wf = db.query(Workflow).filter(Workflow.project_id == project.id).order_by(desc(Workflow.id)).first()
    schema = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).order_by(desc(DatabaseSchema.id)).first()
    endpoints = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()
    artifacts = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).all()
    integrations = db.query(Integration).filter(Integration.project_id == project.id).all()
    latest_test = db.query(TestRun).filter(TestRun.project_id == project.id).order_by(desc(TestRun.id)).first()

    return build_quality_report(
        specification=latest_spec.specification_json if latest_spec else {},
        workflow=wf.workflow_json if wf else {},
        workflow_validation=wf.validation_report if wf else {},
        schema_data=schema.schema_json if schema else {},
        endpoints=[{"method": e.method, "endpoint": e.endpoint, "specification": e.specification_json} for e in endpoints],
        artifacts=[
            {
                "artifact_type": a.artifact_type,
                "artifact_name": a.artifact_name,
                "artifact_content": a.artifact_content,
            }
            for a in artifacts
        ],
        integrations=[
            {
                "provider": i.provider,
                "display_name": i.display_name,
                "is_enabled": i.is_enabled,
                "has_secrets": bool(i.encrypted_secrets),
            }
            for i in integrations
        ],
        latest_test=(
            {
                "failed_count": latest_test.failed_count,
                "passed_count": latest_test.passed_count,
                "warning_count": latest_test.warning_count,
                "coverage_percent": latest_test.coverage_percent,
                "results": latest_test.results_json,
            }
            if latest_test
            else None
        ),
    )
