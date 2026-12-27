from fastapi import APIRouter, Depends
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import enforce_rate_limit, get_current_user
from app.models.models import APIEndpoint, GeneratedArtifact, ProjectSpecification, User
from app.routers.projects import get_owned_project
from app.schemas.ai import ApisGenRequest, BackendGenRequest, FrontendGenRequest
from app.services.domain_blueprint import build_structured_specification
from app.services.generators.api_generator import generate_api_specifications
from app.services.generators.backend_generator import generate_backend_bundle
from app.services.generators.frontend_generator import generate_frontend_bundle
from app.services.orchestrator import next_version_number

router = APIRouter(tags=["Code Generation"], dependencies=[Depends(enforce_rate_limit)])


def _latest_spec(project, db: Session):
    row = (
        db.query(ProjectSpecification)
        .filter(ProjectSpecification.project_id == project.id)
        .order_by(desc(ProjectSpecification.version))
        .first()
    )
    return row.specification_json if row else build_structured_specification(project.description, project_name=project.project_name)


@router.post("/api/ai/frontend")
def generate_frontend(
    payload: FrontendGenRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(payload.project_id, current_user, db)
    spec = _latest_spec(project, db)
    if payload.design_preferences or payload.app_name or payload.hero_title or payload.tagline:
        merged = dict(project.design_preferences or {})
        if payload.design_preferences:
            merged.update(payload.design_preferences)
        project.design_preferences = merged
        spec = dict(spec)
        spec["design_preferences"] = merged
        if payload.app_name is not None and payload.app_name.strip():
            project.project_name = payload.app_name.strip()
            spec["app_name"] = payload.app_name.strip()
        if payload.hero_title is not None:
            spec["hero_title"] = payload.hero_title.strip()
        if payload.tagline is not None:
            project.description = payload.tagline.strip() or project.description
            spec["purpose"] = payload.tagline.strip()
        latest_spec_row = (
            db.query(ProjectSpecification)
            .filter(ProjectSpecification.project_id == project.id)
            .order_by(desc(ProjectSpecification.version))
            .first()
        )
        if latest_spec_row:
            latest_spec_row.specification_json = spec

    bundle = generate_frontend_bundle(spec, design_preferences=project.design_preferences)
    ver = next_version_number(project.id, db)

    db.query(GeneratedArtifact).filter(
        GeneratedArtifact.project_id == project.id,
        GeneratedArtifact.artifact_type.in_(["frontend_spec", "frontend_code"]),
    ).delete(synchronize_session=False)

    for art in bundle["artifacts"]:
        db.add(
            GeneratedArtifact(
                project_id=project.id,
                artifact_type=art["artifact_type"],
                artifact_name=art["artifact_name"],
                artifact_content=art["artifact_content"],
                version=ver,
            )
        )
    db.commit()
    return {"ui_spec": bundle["ui_spec"], "artifacts_count": len(bundle["artifacts"])}


@router.post("/api/ai/backend")
def generate_backend(
    payload: BackendGenRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(payload.project_id, current_user, db)
    spec = _latest_spec(project, db)
    artifacts = generate_backend_bundle(spec)
    ver = next_version_number(project.id, db)

    db.query(GeneratedArtifact).filter(
        GeneratedArtifact.project_id == project.id,
        GeneratedArtifact.artifact_type.in_(["backend_code", "test_code"]),
    ).delete(synchronize_session=False)

    for art in artifacts:
        db.add(
            GeneratedArtifact(
                project_id=project.id,
                artifact_type=art["artifact_type"],
                artifact_name=art["artifact_name"],
                artifact_content=art["artifact_content"],
                version=ver,
            )
        )
    db.commit()
    return {"artifacts_count": len(artifacts), "files": [a["artifact_name"] for a in artifacts]}


@router.post("/api/ai/apis")
def generate_apis(
    payload: ApisGenRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(payload.project_id, current_user, db)
    spec = _latest_spec(project, db)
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
    db.commit()
    return api_bundle


@router.get("/api/projects/{project_id}/openapi")
def get_project_openapi(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    spec = _latest_spec(project, db)
    api_bundle = generate_api_specifications(spec)
    return api_bundle["openapi"]
