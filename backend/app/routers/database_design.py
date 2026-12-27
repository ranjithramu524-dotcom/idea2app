from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import enforce_rate_limit, get_current_user
from app.models.models import DatabaseSchema, ProjectSpecification, User
from app.routers.projects import get_owned_project
from app.schemas.ai import DatabaseSchemaRequest
from app.services.domain_blueprint import build_structured_specification
from app.services.generators.schema_generator import generate_database_schema

router = APIRouter(tags=["Database Designer"], dependencies=[Depends(enforce_rate_limit)])


@router.post("/api/ai/database-schema")
def generate_schema_endpoint(
    payload: DatabaseSchemaRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(payload.project_id, current_user, db)
    spec = payload.specification
    if not spec:
        latest = (
            db.query(ProjectSpecification)
            .filter(ProjectSpecification.project_id == project.id)
            .order_by(desc(ProjectSpecification.version))
            .first()
        )
        spec = latest.specification_json if latest else build_structured_specification(project.description, project_name=project.project_name)

    bundle = generate_database_schema(spec, schema_override=payload.schema_override)
    existing = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    if existing:
        existing.schema_json = bundle["schema_json"]
        existing.migration_content = bundle["migration_content"]
        existing.sql_ddl = bundle["sql_ddl"]
        existing.validation_status = bundle["validation_status"]
    else:
        db.add(
            DatabaseSchema(
                project_id=project.id,
                schema_json=bundle["schema_json"],
                migration_content=bundle["migration_content"],
                sql_ddl=bundle["sql_ddl"],
                validation_status=bundle["validation_status"],
            )
        )
    db.commit()
    return bundle


@router.get("/api/projects/{project_id}/schema")
def get_project_schema(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    row = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Database schema not generated yet.")
    return {
        "project_id": project.id,
        "schema_json": row.schema_json,
        "sql_ddl": row.sql_ddl,
        "migration_content": row.migration_content,
        "validation_status": row.validation_status,
        "database_preference": project.database_preference,
        "updated_at": row.updated_at.isoformat(),
    }


@router.post("/api/projects/{project_id}/migrations")
def regenerate_migrations(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    row = db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).first()
    latest_spec = (
        db.query(ProjectSpecification)
        .filter(ProjectSpecification.project_id == project.id)
        .order_by(desc(ProjectSpecification.version))
        .first()
    )
    spec = latest_spec.specification_json if latest_spec else build_structured_specification(project.description, project_name=project.project_name)
    bundle = generate_database_schema(spec, schema_override=row.schema_json if row else None)
    if row:
        row.migration_content = bundle["migration_content"]
        row.sql_ddl = bundle["sql_ddl"]
        row.validation_status = bundle["validation_status"]
    else:
        row = DatabaseSchema(
            project_id=project.id,
            schema_json=bundle["schema_json"],
            migration_content=bundle["migration_content"],
            sql_ddl=bundle["sql_ddl"],
            validation_status=bundle["validation_status"],
        )
        db.add(row)
    db.commit()
    return {
        "migration_content": bundle["migration_content"],
        "sql_ddl": bundle["sql_ddl"],
        "validation_status": bundle["validation_status"],
        "validation_errors": bundle["validation_errors"],
    }
