from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import enforce_rate_limit, get_current_user, mask_secret, sanitize_text
from app.models.models import (
    APIEndpoint,
    AgentRun,
    DatabaseSchema,
    Deployment,
    GeneratedArtifact,
    GenerationJob,
    Integration,
    Project,
    ProjectSpecification,
    ProjectVersion,
    SimulationRun,
    TestRun,
    User,
    Workflow,
)
from app.schemas.project import (
    ALLOWED_PROJECT_STATUSES,
    DashboardStatsOut,
    ProjectCreate,
    ProjectDetailOut,
    ProjectSummaryOut,
    ProjectUpdate,
)

router = APIRouter(prefix="/api/projects", tags=["Projects"], dependencies=[Depends(enforce_rate_limit)])


def get_owned_project(project_id: int, user: User, db: Session) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have access to this project.")
    return project


@router.get("/stats/dashboard", response_model=DashboardStatsOut)
def dashboard_stats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    projects = db.query(Project).filter(Project.user_id == current_user.id).all()
    project_ids = [p.id for p in projects]

    counts = {s: 0 for s in ALLOWED_PROJECT_STATUSES}
    templates_count = 0
    for p in projects:
        if p.status in counts:
            counts[p.status] += 1
        if p.is_template:
            templates_count += 1

    total_generations = 0
    total_endpoints = 0
    total_tables = 0
    recent_jobs_out = []
    verified_count = 0
    attention_required_count = 0
    active_jobs_count = 0
    agent_runs_count = 0
    mode_breakdown: dict = {"text": 0, "voice": 0, "screenshot": 0, "multimodal": 0}
    recent_agent_activity = []

    for p in projects:
        gm = getattr(p, "generation_mode", "text") or "text"
        mode_breakdown[gm] = mode_breakdown.get(gm, 0) + 1

    if project_ids:
        jobs = (
            db.query(GenerationJob)
            .filter(GenerationJob.project_id.in_(project_ids))
            .order_by(desc(GenerationJob.created_at))
            .limit(10)
            .all()
        )
        total_generations = db.query(GenerationJob).filter(GenerationJob.project_id.in_(project_ids)).count()
        active_jobs_count = (
            db.query(GenerationJob)
            .filter(
                GenerationJob.project_id.in_(project_ids),
                GenerationJob.status.in_(["queued", "running"]),
            )
            .count()
        )
        total_endpoints = db.query(APIEndpoint).filter(APIEndpoint.project_id.in_(project_ids)).count()
        schemas = db.query(DatabaseSchema).filter(DatabaseSchema.project_id.in_(project_ids)).all()
        for sc in schemas:
            entities = (sc.schema_json or {}).get("entities", [])
            total_tables += len(entities)

        # Latest test status per project -> real verified vs attention counts
        latest_tests: dict = {}
        for tr in db.query(TestRun).filter(TestRun.project_id.in_(project_ids)).order_by(desc(TestRun.id)).all():
            if tr.project_id not in latest_tests:
                latest_tests[tr.project_id] = tr
        for p in projects:
            tr = latest_tests.get(p.id)
            if p.status == "Failed" or (tr and tr.failed_count > 0):
                attention_required_count += 1
            elif tr and tr.failed_count == 0 and tr.passed_count > 0:
                verified_count += 1
            elif p.health_score < 60:
                attention_required_count += 1

        # Recent real AI Agent runs across workspace
        agent_runs_count = db.query(AgentRun).filter(AgentRun.project_id.in_(project_ids)).count()
        recent_agent_rows = (
            db.query(AgentRun)
            .filter(AgentRun.project_id.in_(project_ids))
            .order_by(desc(AgentRun.id))
            .limit(6)
            .all()
        )

        project_map = {p.id: p.project_name for p in projects}
        recent_jobs_out = [
            {
                "id": j.id,
                "project_id": j.project_id,
                "project_name": project_map.get(j.project_id, f"Project #{j.project_id}"),
                "job_type": j.job_type,
                "status": j.status,
                "progress": j.progress,
                "current_step": j.current_step,
                "created_at": j.created_at.isoformat(),
            }
            for j in jobs
        ]
        recent_agent_activity = [
            {
                "id": ar.id,
                "project_id": ar.project_id,
                "project_name": project_map.get(ar.project_id, f"Project #{ar.project_id}"),
                "execution_mode": ar.execution_mode,
                "status": ar.status,
                "agents_count": len(ar.agents_json or []),
                "quality_score": ar.quality_score,
                "completeness_score": ar.completeness_score,
                "created_at": ar.created_at.isoformat(),
            }
            for ar in recent_agent_rows
        ]

    has_user_key = bool(current_user.encrypted_llm_key)
    ai_mode = (
        f"Configured LLM ({current_user.preferred_llm_model})"
        if (has_user_key or settings.llm_configured)
        else "Demo AI Engine (No External API Key)"
    )

    return DashboardStatsOut(
        total_applications=len(projects),
        draft_count=counts["Draft"],
        planning_count=counts["Planning"],
        generating_count=counts["Generating"],
        ready_count=counts["Ready for Preview"],
        testing_count=counts["Testing"],
        published_count=counts["Published"],
        failed_count=counts["Failed"],
        saved_templates_count=templates_count,
        total_generations=total_generations,
        total_endpoints_generated=total_endpoints,
        total_tables_generated=total_tables,
        verified_count=verified_count,
        attention_required_count=attention_required_count,
        active_jobs_count=active_jobs_count,
        agent_runs_count=agent_runs_count,
        mode_breakdown=mode_breakdown,
        recent_agent_activity=recent_agent_activity,
        recent_jobs=recent_jobs_out,
        ai_mode=ai_mode,
    )


@router.post("", response_model=ProjectSummaryOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = Project(
        user_id=current_user.id,
        project_name=sanitize_text(payload.project_name),
        description=sanitize_text(payload.description),
        app_type=payload.app_type,
        generation_mode=payload.generation_mode,
        tech_stack=payload.tech_stack or {},
        status="Draft",
        design_preferences=payload.design_preferences
        or {
            "theme": "accenture-corporate-blue",
            "accent_color": "#A100FF",
            "secondary_color": "#0070AD",
            "highlight_color": "#00D4FF",
            "font": "Inter",
            "layout": "sidebar-dashboard",
            "card_style": "glassmorphism",
            "button_style": "sharp-tech",
        },
        auth_config=payload.auth_config or {"enabled": True, "roles": ["user", "admin"], "jwt": True},
        database_preference=payload.database_preference,
        external_apis_enabled=payload.external_apis_enabled,
        is_template=payload.is_template,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get("", response_model=List[ProjectSummaryOut])
def list_projects(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    templates_only: bool = Query(default=False),
    sort_by: str = Query(default="updated_at"),
    sort_order: str = Query(default="desc"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Project).filter(Project.user_id == current_user.id)

    if status_filter and status_filter != "All":
        query = query.filter(Project.status == status_filter)
    if templates_only:
        query = query.filter(Project.is_template == True)  # noqa: E712
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (Project.project_name.ilike(term)) | (Project.description.ilike(term))
        )

    sort_col = {
        "created_at": Project.created_at,
        "updated_at": Project.updated_at,
        "name": Project.project_name,
        "health_score": Project.health_score,
    }.get(sort_by, Project.updated_at)

    if sort_order == "asc":
        query = query.order_by(sort_col.asc())
    else:
        query = query.order_by(sort_col.desc())

    rows = query.all()
    if not rows:
        return []

    project_ids = [p.id for p in rows]
    wf_map = {
        w.project_id: w.validation_status
        for w in db.query(Workflow).filter(Workflow.project_id.in_(project_ids)).all()
    }
    test_map: dict = {}
    for t in db.query(TestRun).filter(TestRun.project_id.in_(project_ids)).order_by(desc(TestRun.id)).all():
        if t.project_id not in test_map:
            test_map[t.project_id] = {
                "passed": t.passed_count,
                "failed": t.failed_count,
                "warnings": t.warning_count,
                "coverage_percent": t.coverage_percent,
            }
    dep_map: dict = {}
    for d in db.query(Deployment).filter(Deployment.project_id.in_(project_ids)).order_by(desc(Deployment.id)).all():
        if d.project_id not in dep_map:
            dep_map[d.project_id] = {"status": d.status, "deployment_url": d.deployment_url}
    ver_map: dict = {}
    for v in db.query(ProjectVersion).filter(ProjectVersion.project_id.in_(project_ids)).order_by(desc(ProjectVersion.version_number)).all():
        if v.project_id not in ver_map:
            ver_map[v.project_id] = v.version_number
    sim_map: dict = {}
    for s in db.query(SimulationRun).filter(SimulationRun.project_id.in_(project_ids)).order_by(desc(SimulationRun.id)).all():
        if s.project_id not in sim_map:
            sim_map[s.project_id] = s.status
    agent_map: dict = {}
    for a in db.query(AgentRun).filter(AgentRun.project_id.in_(project_ids)).order_by(desc(AgentRun.id)).all():
        if a.project_id not in agent_map:
            agent_map[a.project_id] = {"quality_score": a.quality_score, "agents_count": len(a.agents_json or [])}

    out = []
    for p in rows:
        dep = dep_map.get(p.id, {})
        ag = agent_map.get(p.id, {})
        out.append(
            ProjectSummaryOut(
                id=p.id,
                user_id=p.user_id,
                project_name=p.project_name,
                description=p.description,
                app_type=p.app_type,
                generation_mode=getattr(p, "generation_mode", "text") or "text",
                tech_stack=getattr(p, "tech_stack", None) or {},
                status=p.status,
                design_preferences=p.design_preferences or {},
                database_preference=p.database_preference,
                external_apis_enabled=p.external_apis_enabled,
                is_template=p.is_template,
                health_score=p.health_score,
                workflow_status=wf_map.get(p.id),
                test_summary=test_map.get(p.id),
                simulation_status=sim_map.get(p.id),
                quality_score=ag.get("quality_score"),
                agents_count=ag.get("agents_count", 0),
                deployment_status=dep.get("status"),
                deployment_url=dep.get("deployment_url"),
                latest_version=ver_map.get(p.id, 0),
                created_at=p.created_at,
                updated_at=p.updated_at,
            )
        )
    return out


@router.get("/{project_id}", response_model=ProjectDetailOut)
def get_project_detail(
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
    workflow = db.query(Workflow).filter(Workflow.project_id == project.id).order_by(desc(Workflow.id)).first()
    schema_row = (
        db.query(DatabaseSchema).filter(DatabaseSchema.project_id == project.id).order_by(desc(DatabaseSchema.id)).first()
    )
    endpoints = db.query(APIEndpoint).filter(APIEndpoint.project_id == project.id).order_by(APIEndpoint.id).all()
    artifacts = (
        db.query(GeneratedArtifact)
        .filter(GeneratedArtifact.project_id == project.id)
        .order_by(GeneratedArtifact.artifact_type, GeneratedArtifact.artifact_name)
        .all()
    )
    versions = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.project_id == project.id)
        .order_by(desc(ProjectVersion.version_number))
        .all()
    )
    integrations = db.query(Integration).filter(Integration.project_id == project.id).all()
    latest_deploy = (
        db.query(Deployment).filter(Deployment.project_id == project.id).order_by(desc(Deployment.id)).first()
    )
    latest_test = db.query(TestRun).filter(TestRun.project_id == project.id).order_by(desc(TestRun.id)).first()

    return ProjectDetailOut(
        id=project.id,
        user_id=project.user_id,
        project_name=project.project_name,
        description=project.description,
        app_type=project.app_type,
        generation_mode=getattr(project, "generation_mode", "text") or "text",
        tech_stack=getattr(project, "tech_stack", None) or {},
        status=project.status,
        design_preferences=project.design_preferences or {},
        auth_config=project.auth_config or {},
        database_preference=project.database_preference,
        external_apis_enabled=project.external_apis_enabled,
        is_template=project.is_template,
        health_score=project.health_score,
        created_at=project.created_at,
        updated_at=project.updated_at,
        specification=latest_spec.specification_json if latest_spec else None,
        workflow=workflow.workflow_json if workflow else None,
        workflow_validation_status=workflow.validation_status if workflow else None,
        workflow_validation_report=workflow.validation_report if workflow else None,
        schema_data=schema_row.schema_json if schema_row else None,
        migration_content=schema_row.migration_content if schema_row else None,
        sql_ddl=schema_row.sql_ddl if schema_row else None,
        endpoints=[
            {
                "id": e.id,
                "endpoint": e.endpoint,
                "method": e.method,
                "specification": e.specification_json,
            }
            for e in endpoints
        ],
        artifacts=[
            {
                "id": a.id,
                "artifact_type": a.artifact_type,
                "artifact_name": a.artifact_name,
                "artifact_content": a.artifact_content,
                "version": a.version,
                "created_at": a.created_at.isoformat(),
            }
            for a in artifacts
        ],
        versions=[
            {
                "id": v.id,
                "version_number": v.version_number,
                "change_summary": v.change_summary,
                "created_at": v.created_at.isoformat(),
            }
            for v in versions
        ],
        integrations=[
            {
                "id": i.id,
                "provider": i.provider,
                "display_name": i.display_name,
                "configuration_reference": i.configuration_reference,
                "has_secrets": bool(i.encrypted_secrets),
                "is_enabled": i.is_enabled,
            }
            for i in integrations
        ],
        latest_deployment=(
            {
                "id": latest_deploy.id,
                "deployment_url": latest_deploy.deployment_url,
                "preview_url": latest_deploy.preview_url,
                "provider": latest_deploy.provider,
                "status": latest_deploy.status,
                "env_config_json": {
                    k: (mask_secret(str(v)) if any(s in k.lower() for s in ["key", "secret", "pass", "token"]) else v)
                    for k, v in (latest_deploy.env_config_json or {}).items()
                },
                "deployment_logs": latest_deploy.deployment_logs,
                "version_number": latest_deploy.version_number,
                "updated_at": latest_deploy.updated_at.isoformat(),
            }
            if latest_deploy
            else None
        ),
        latest_test_run=(
            {
                "id": latest_test.id,
                "summary": latest_test.summary_json,
                "results": latest_test.results_json,
                "passed_count": latest_test.passed_count,
                "failed_count": latest_test.failed_count,
                "warning_count": latest_test.warning_count,
                "coverage_percent": latest_test.coverage_percent,
                "created_at": latest_test.created_at.isoformat(),
            }
            if latest_test
            else None
        ),
        sandbox_data=project.sandbox_data or {},
    )


@router.put("/{project_id}", response_model=ProjectSummaryOut)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)

    if payload.project_name is not None:
        project.project_name = sanitize_text(payload.project_name)
    if payload.description is not None:
        project.description = sanitize_text(payload.description)
    if payload.app_type is not None:
        project.app_type = payload.app_type
    if payload.status is not None:
        if payload.status not in ALLOWED_PROJECT_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid status. Must be one of {ALLOWED_PROJECT_STATUSES}",
            )
        project.status = payload.status
    if payload.design_preferences is not None:
        merged = dict(project.design_preferences or {})
        merged.update(payload.design_preferences)
        project.design_preferences = merged
    if payload.auth_config is not None:
        project.auth_config = payload.auth_config
    if payload.database_preference is not None:
        project.database_preference = payload.database_preference
    if payload.external_apis_enabled is not None:
        project.external_apis_enabled = payload.external_apis_enabled
    if payload.is_template is not None:
        project.is_template = payload.is_template

    db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    db.delete(project)
    db.commit()
    return {"message": "Project deleted successfully.", "project_id": project_id}
