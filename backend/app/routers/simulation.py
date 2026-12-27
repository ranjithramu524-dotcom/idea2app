from fastapi import APIRouter, Depends
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import enforce_rate_limit, get_current_user
from app.models.models import (
    APIEndpoint,
    GeneratedArtifact,
    ProjectSpecification,
    SimulationRun,
    User,
    Workflow,
)
from app.routers.projects import get_owned_project
from app.schemas.ai import SimulationRequest
from app.services.digital_twin import run_digital_twin_simulation
from app.services.domain_blueprint import build_structured_specification

router = APIRouter(tags=["Digital Twin Simulation"], dependencies=[Depends(enforce_rate_limit)])


@router.post("/api/projects/{project_id}/simulate")
def simulate_digital_twin(
    project_id: int,
    payload: SimulationRequest,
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
    endpoints = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).all()
    artifacts = db.query(GeneratedArtifact).filter(GeneratedArtifact.project_id == project.id).all()

    report = run_digital_twin_simulation(
        specification=spec,
        workflow=wf.workflow_json if wf else {},
        endpoints=[{"method": e.method, "endpoint": e.endpoint, "specification": e.specification_json} for e in endpoints],
        artifacts=[
            {"artifact_type": a.artifact_type, "artifact_name": a.artifact_name, "artifact_content": a.artifact_content}
            for a in artifacts
        ],
        sandbox_data=project.sandbox_data or {},
        scenario_text=payload.scenario,
        synthetic_users_count=payload.synthetic_users_count,
    )

    sim_row = SimulationRun(
        project_id=project.id,
        scenario_text=payload.scenario,
        synthetic_users_count=report["synthetic_users_count"],
        status=report["status"],
        steps_json=report["steps"],
        summary_json=report["summary"],
    )
    db.add(sim_row)
    db.commit()
    db.refresh(sim_row)

    return {
        "id": sim_row.id,
        "created_at": sim_row.created_at.isoformat(),
        **report,
    }


@router.get("/api/projects/{project_id}/simulations")
def list_simulations(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    rows = (
        db.query(SimulationRun)
        .filter(SimulationRun.project_id == project.id)
        .order_by(desc(SimulationRun.id))
        .limit(10)
        .all()
    )
    return [
        {
            "id": r.id,
            "scenario": r.scenario_text,
            "synthetic_users_count": r.synthetic_users_count,
            "status": r.status,
            "steps": r.steps_json,
            "summary": r.summary_json,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
