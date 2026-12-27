import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import encrypt_secret, enforce_rate_limit, get_current_user, sanitize_text
from app.models.models import Integration, User
from app.routers.projects import get_owned_project
from app.schemas.ai import IntegrationCreateRequest

router = APIRouter(tags=["Integrations Hub"], dependencies=[Depends(enforce_rate_limit)])

SUPPORTED_PROVIDERS = {
    "email": {"name": "Transactional Email (Resend / SendGrid / SMTP)", "fields": ["from_email", "smtp_host"], "secret_fields": ["api_key"]},
    "payment": {"name": "Payment Gateway (Stripe)", "fields": ["currency", "webhook_endpoint"], "secret_fields": ["secret_key"]},
    "maps": {"name": "Maps & Geolocation (Google Maps / Mapbox)", "fields": ["default_region"], "secret_fields": ["api_key"]},
    "ai": {"name": "AI Inference (OpenAI / Anthropic)", "fields": ["model", "temperature"], "secret_fields": ["api_key"]},
    "storage": {"name": "Object Storage (S3 / Supabase Storage)", "fields": ["bucket_name", "region"], "secret_fields": ["access_key"]},
    "notifications": {"name": "Push & Webhooks (Slack / Firebase)", "fields": ["channel"], "secret_fields": ["webhook_url"]},
}


@router.get("/api/integrations/catalog")
def get_integrations_catalog():
    return SUPPORTED_PROVIDERS


@router.get("/api/projects/{project_id}/integrations")
def list_project_integrations(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    rows = db.query(Integration).filter(Integration.project_id == project.id).all()
    return [
        {
            "id": r.id,
            "provider": r.provider,
            "display_name": r.display_name,
            "configuration_reference": r.configuration_reference,
            "has_secrets": bool(r.encrypted_secrets),
            "is_enabled": r.is_enabled,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/api/projects/{project_id}/integrations", status_code=status.HTTP_201_CREATED)
def add_project_integration(
    project_id: int,
    payload: IntegrationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    if payload.provider not in SUPPORTED_PROVIDERS:
        raise HTTPException(status_code=400, detail=f"Unsupported provider. Choose from {list(SUPPORTED_PROVIDERS.keys())}")

    encrypted = encrypt_secret(json.dumps(payload.secrets)) if payload.secrets else None
    row = Integration(
        project_id=project.id,
        provider=payload.provider,
        display_name=sanitize_text(payload.display_name),
        configuration_reference=payload.configuration_reference,
        encrypted_secrets=encrypted,
        is_enabled=payload.is_enabled,
    )
    db.add(row)
    project.external_apis_enabled = True
    db.commit()
    db.refresh(row)

    return {
        "id": row.id,
        "provider": row.provider,
        "display_name": row.display_name,
        "configuration_reference": row.configuration_reference,
        "has_secrets": bool(row.encrypted_secrets),
        "is_enabled": row.is_enabled,
    }


@router.delete("/api/projects/{project_id}/integrations/{integration_id}")
def delete_project_integration(
    project_id: int,
    integration_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    row = (
        db.query(Integration)
        .filter(Integration.id == integration_id, Integration.project_id == project.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Integration not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": integration_id}
