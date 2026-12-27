from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import enforce_rate_limit, get_current_user
from app.models.models import APIEndpoint, DatabaseSchema, User, Workflow
from app.routers.projects import get_owned_project
from app.schemas.ai import WorkflowUpdateRequest, WorkflowValidateRequest
from app.services.workflow_engine import validate_workflow

router = APIRouter(tags=["Workflow Engine"], dependencies=[Depends(enforce_rate_limit)])


@router.get("/api/projects/{project_id}/workflow")
def get_project_workflow(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
    if not wf:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow has not been planned yet.")
    return {
        "project_id": project.id,
        "workflow": wf.workflow_json,
        "validation_status": wf.validation_status,
        "validation_report": wf.validation_report,
        "updated_at": wf.updated_at.isoformat(),
    }


@router.put("/api/projects/{project_id}/workflow")
def update_project_workflow(
    project_id: int,
    payload: WorkflowUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    schema = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    endpoints = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()

    report = validate_workflow(
        payload.workflow,
        schema_data=schema.schema_json if schema else None,
        endpoints=[{"method": e.method, "endpoint": e.endpoint} for e in endpoints],
        auth_required=bool((project.auth_config or {}).get("enabled", True)),
    )

    wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
    if wf:
        wf.workflow_json = payload.workflow
        wf.validation_status = report["status"]
        wf.validation_report = report
    else:
        wf = Workflow(
            project_id=project.id,
            workflow_json=payload.workflow,
            validation_status=report["status"],
            validation_report=report,
        )
        db.add(wf)
    db.commit()
    db.refresh(wf)
    return {
        "workflow": wf.workflow_json,
        "validation_status": wf.validation_status,
        "validation_report": wf.validation_report,
    }


@router.post("/api/workflow/validate")
def validate_workflow_endpoint(
    payload: WorkflowValidateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    schema_data = payload.schema_data
    endpoints = payload.endpoints
    if payload.project_id:
        project = get_owned_project(payload.project_id, current_user, db)
        if not schema_data:
            s = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
            schema_data = s.schema_json if s else None
        if not endpoints:
            eps = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()
            endpoints = [{"method": e.method, "endpoint": e.endpoint} for e in eps]

    return validate_workflow(
        payload.workflow,
        schema_data=schema_data,
        endpoints=endpoints,
        auth_required=payload.auth_required,
    )
