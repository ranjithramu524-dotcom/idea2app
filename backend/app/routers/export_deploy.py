from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    bearer_scheme,
    decode_access_token,
    enforce_rate_limit,
    get_current_user,
    mask_secret,
    sanitize_text,
)
from app.models.models import (
    DatabaseSchema,
    Deployment,
    GeneratedArtifact,
    Project,
    ProjectSpecification,
    ProjectVersion,
    User,
    Workflow,
)
from app.routers.projects import get_owned_project
from app.schemas.ai import DeployRequest, PreviewActionRequest
from app.services.deployer import execute_deployment_workflow
from app.services.domain_blueprint import build_structured_specification
from app.services.exporter import build_project_zip
from app.services.generators.api_generator import generate_api_specifications
from app.services.generators.frontend_generator import generate_frontend_bundle

router = APIRouter(tags=["Export & Deployment"], dependencies=[Depends(enforce_rate_limit)])


def _resolve_optional_user_id(credentials: Optional[HTTPAuthorizationCredentials]) -> Optional[int]:
    if not credentials or not credentials.credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        return None
    try:
        return int(payload["sub"])
    except (TypeError, ValueError):
        return None


def _get_published_or_owned_project(
    project_id: int,
    db: Session,
    credentials: Optional[HTTPAuthorizationCredentials],
) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    user_id = _resolve_optional_user_id(credentials)
    if project.status != "Published" and project.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This application is not published yet. Publish it from the Studio to make it accessible.",
        )
    return project


@router.get("/api/published/{project_id}")
def get_published_website(
    project_id: int,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    project = _get_published_or_owned_project(project_id, db, credentials)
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

    ui_artifact = (
        db.query(GeneratedArtifact)
        .filter(
            GeneratedArtifact.project_id == project.id,
            GeneratedArtifact.artifact_name == "ui_spec.json",
        )
        .first()
    )
    if ui_artifact:
        import json
        try:
            ui_spec = json.loads(ui_artifact.artifact_content)
        except Exception:
            ui_spec = generate_frontend_bundle(spec, project.design_preferences)["ui_spec"]
    else:
        ui_spec = generate_frontend_bundle(spec, project.design_preferences)["ui_spec"]

    latest_ver = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.project_id == project.id)
        .order_by(desc(ProjectVersion.version_number))
        .first()
    )

    return {
        "id": project.id,
        "project_name": project.project_name,
        "description": project.description,
        "status": project.status,
        "design_preferences": project.design_preferences or {},
        "ui_spec": ui_spec,
        "sandbox_data": project.sandbox_data or {},
        "version": latest_ver.version_number if latest_ver else 1,
    }


@router.post("/api/published/{project_id}/action")
def execute_published_website_action(
    project_id: int,
    payload: PreviewActionRequest,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    project = _get_published_or_owned_project(project_id, db, credentials)
    sandbox = dict(project.sandbox_data or {})
    action = payload.action_type.lower()
    entity = payload.entity

    if action == "login":
        email = str(payload.payload.get("email", "")).strip()
        role = str(payload.payload.get("role", "user")).strip()
        if not email:
            raise HTTPException(status_code=422, detail="Email is required.")
        return {
            "status": "authenticated",
            "session": {
                "email": email,
                "role": role,
                "name": email.split("@")[0].title(),
                "token_preview": "published.jwt.session",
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
            "session": {"email": email, "role": role, "name": sanitize_text(name), "token_preview": "published.jwt.session"},
        }

    if action == "upload":
        filename = sanitize_text(str(payload.payload.get("filename", "document.pdf")))
        uploads = list(sandbox.get("_uploads", []))
        entry = {
            "id": len(uploads) + 1,
            "filename": filename,
            "size": payload.payload.get("size", "142 KB"),
            "uploaded_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
            "url": f"/published-files/{filename}",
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
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
        sandbox[entity] = rows
        project.sandbox_data = sandbox
        db.commit()
        return {"status": "updated", "record": updated, "items": rows}

    if action == "delete":
        new_rows = [r for r in rows if str(r.get("id")) != str(payload.record_id)]
        if len(new_rows) == len(rows):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
        sandbox[entity] = new_rows
        project.sandbox_data = sandbox
        db.commit()
        return {"status": "deleted", "items": new_rows}

    raise HTTPException(status_code=400, detail=f"Unsupported action '{action}'.")


@router.post("/api/projects/{project_id}/export")
def export_project_zip(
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
    spec = (
        latest_spec.specification_json
        if latest_spec
        else build_structured_specification(project.description, project_name=project.project_name)
    )
    wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
    schema = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    artifacts = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).all()
    api_bundle = generate_api_specifications(spec)

    if not artifacts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Generate the application first before exporting source code.",
        )

    zip_bytes = build_project_zip(
        project_name=project.project_name,
        description=project.description,
        specification=spec,
        workflow=wf.workflow_json if wf else {},
        schema_data=schema.schema_json if schema else {},
        sql_ddl=schema.sql_ddl if schema else "",
        migration_content=schema.migration_content if schema else "",
        openapi_doc=api_bundle["openapi"],
        artifacts=[
            {
                "artifact_type": a.artifact_type,
                "artifact_name": a.artifact_name,
                "artifact_content": a.artifact_content,
            }
            for a in artifacts
        ],
    )

    safe_slug = "".join(c if c.isalnum() or c in "-_" else "-" for c in project.project_name.lower()).strip("-") or "idea2app-project"
    return Response(
        content=zip_bytes,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{safe_slug}-fullstack.zip"'},
    )


@router.post("/api/projects/{project_id}/deploy")
def deploy_project(
    project_id: int,
    payload: DeployRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
    artifacts_count = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).count()
    latest_ver = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.project_id == project.id)
        .order_by(desc(ProjectVersion.version_number))
        .first()
    )

    app_name = payload.app_name or project.project_name
    result = execute_deployment_workflow(
        project_id=project.id,
        app_name=app_name,
        provider=payload.provider,
        env_config=payload.env_config,
        workflow_valid=(wf.validation_status == "valid") if wf else False,
        artifacts_count=artifacts_count,
    )

    dep = Deployment(
        project_id=project.id,
        deployment_url=result["deployment_url"],
        preview_url=result["preview_url"],
        provider=payload.provider,
        status=result["status"],
        env_config_json=payload.env_config,
        deployment_logs=result["deployment_logs"],
        version_number=latest_ver.version_number if latest_ver else 1,
    )
    db.add(dep)
    if result["status"] in ("live", "package_ready"):
        project.status = "Published"
    elif result["status"] == "failed":
        project.status = "Failed"
    db.commit()
    db.refresh(dep)

    return {
        "id": dep.id,
        "provider": dep.provider,
        "status": dep.status,
        "preview_url": dep.preview_url,
        "deployment_url": dep.deployment_url,
        "deployment_logs": dep.deployment_logs,
        "version_number": dep.version_number,
        "created_at": dep.created_at.isoformat(),
    }


@router.get("/api/projects/{project_id}/deployment")
def get_deployment_status(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    rows = db.query(Deployment).filter(Deployment.project_id == project.id).order_by(desc(Deployment.id)).limit(5).all()
    return [
        {
            "id": d.id,
            "provider": d.provider,
            "status": d.status,
            "preview_url": d.preview_url,
            "deployment_url": d.deployment_url,
            "env_config_json": {
                k: (mask_secret(str(v)) if any(s in k.lower() for s in ["key", "secret", "pass", "token"]) else v)
                for k, v in (d.env_config_json or {}).items()
            },
            "deployment_logs": d.deployment_logs,
            "version_number": d.version_number,
            "updated_at": d.updated_at.isoformat(),
        }
        for d in rows
    ]
