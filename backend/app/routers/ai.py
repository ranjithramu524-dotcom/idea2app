from typing import Any, Dict
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, get_db
from app.core.security import enforce_rate_limit, get_current_user, mask_secret
from app.models.models import (
    AIConversation,
    APIEndpoint,
    AgentRun,
    DatabaseSchema,
    Deployment,
    GeneratedArtifact,
    GenerationJob,
    Project,
    ProjectSpecification,
    ProjectVersion,
    SimulationRun,
    TestRun,
    User,
    Workflow,
)
from app.routers.projects import get_owned_project
from app.schemas.ai import (
    AnalyzeRequest,
    ChatRequest,
    ClarifyRequest,
    GenerateRequest,
    ModifyRequest,
    PlanRequest,
    RollbackRequest,
    UpdateSpecRequest,
)
from app.services.conversational_editor import analyze_modification_request, apply_modification_plan
from app.services.design_themes import NAMED_COLOR_SWATCHES, THEME_PRESETS, get_theme_preset, recommend_theme_for_idea
from app.services.domain_blueprint import build_structured_specification, generate_clarification_questions
from app.services.generators.api_generator import generate_api_specifications
from app.services.generators.schema_generator import generate_database_schema
from app.services.health_analyzer import compute_health_and_intelligence
from app.services.llm_client import call_llm_json, resolve_llm_config
from app.services.orchestrator import apply_targeted_modification, compare_project_versions, persist_full_generation
from app.services.workflow_engine import generate_workflow_from_spec, validate_workflow

router = APIRouter(tags=["AI Engine"], dependencies=[Depends(enforce_rate_limit)])


@router.get("/api/ai/status")
def ai_provider_status(current_user: User = Depends(get_current_user)):
    api_key, base_url, model, mode_label = resolve_llm_config(current_user)
    return {
        "llm_configured": bool(api_key),
        "mode": mode_label,
        "model": model,
        "base_url": base_url,
        "message": (
            f"Connected to live LLM provider ({model})."
            if api_key
            else "Running in clearly labeled Demo AI Engine mode (deterministic domain synthesis). Configure an OpenAI-compatible key in Settings or .env to use a live LLM."
        ),
    }


@router.get("/api/ai/themes")
def list_design_themes():
    return {
        "themes": THEME_PRESETS,
        "named_colors": NAMED_COLOR_SWATCHES,
    }


@router.post("/api/ai/recommend-theme")
async def recommend_theme_endpoint(
    payload: ClarifyRequest,
    current_user: User = Depends(get_current_user),
):
    rec = recommend_theme_for_idea(payload.prompt)
    llm_data, mode_label, _ = await call_llm_json(
        system_prompt=(
            "Given an app idea, pick the best theme ID strictly from: "
            + ", ".join(t["id"] for t in THEME_PRESETS)
            + ". Return JSON with 'theme_id' and concise 1-sentence 'rationale'."
        ),
        user_prompt=payload.prompt,
        user=current_user,
    )
    if isinstance(llm_data, dict) and llm_data.get("theme_id"):
        preset = get_theme_preset(llm_data["theme_id"])
        if preset["id"] == llm_data["theme_id"]:
            rec["recommended_theme_id"] = preset["id"]
            rec["recommended_theme_name"] = preset["name"]
            if llm_data.get("rationale"):
                rec["rationale"] = str(llm_data["rationale"])
            rec["design_preferences"].update(
                {
                    "theme": preset["id"],
                    "accent_color": preset["accent_color"],
                    "secondary_color": preset["secondary_color"],
                    "highlight_color": preset["highlight_color"],
                    "font": preset["font"],
                    "layout": preset["layout"],
                    "card_style": preset["card_style"],
                    "button_style": preset["button_style"],
                    "border_radius": preset["border_radius"],
                    "density": preset["density"],
                    "shadow_glow": preset["shadow_glow"],
                    "glass_opacity": preset["glass_opacity"],
                    "background_effect": preset["background_effect"],
                }
            )
    rec["ai_mode"] = mode_label
    return rec


@router.post("/api/ai/clarify")
def clarify_idea(payload: ClarifyRequest, current_user: User = Depends(get_current_user)):
    return generate_clarification_questions(payload.prompt, payload.answers)


@router.post("/api/ai/analyze")
async def analyze_requirements(
    payload: AnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_name = None
    project = None
    if payload.project_id:
        project = get_owned_project(payload.project_id, current_user, db)
        project_name = project.project_name

    # Deterministic structured baseline
    spec = build_structured_specification(
        prompt=payload.prompt,
        supporting_document_text=payload.supporting_document_text,
        app_type=payload.app_type,
        design_preferences=payload.design_preferences,
        database_preference=payload.database_preference,
        auth_requirements=payload.auth_requirements,
        external_apis_needed=payload.external_apis_needed,
        project_name=project_name,
    )

    # Optionally enrich via configured live LLM
    llm_data, mode_label, llm_err = await call_llm_json(
        system_prompt=(
            "You are Idea2App's senior software architect. Given a user's app description, "
            "return a JSON object refining 'app_name', 'purpose', 'target_users' (list of strings), "
            "'core_features' (list of strings), and 'business_rules' (list of strings)."
        ),
        user_prompt=f"Prompt: {payload.prompt}\nDocument: {(payload.supporting_document_text or '')[:2000]}",
        user=current_user,
    )
    if isinstance(llm_data, dict):
        for key in ["app_name", "purpose", "target_users", "core_features", "business_rules"]:
            if llm_data.get(key):
                spec[key] = llm_data[key]

    if project:
        latest_spec = (
            db.query(ProjectSpecification)
            .filter(ProjectSpecification.project_id == project.id)
            .order_by(desc(ProjectSpecification.version))
            .first()
        )
        next_ver = (latest_spec.version + 1) if latest_spec else 1
        db.add(ProjectSpecification(project_id=project.id, specification_json=spec, version=next_ver))
        project.status = "Planning"
        db.commit()

    return {
        "specification": spec,
        "ai_mode": mode_label,
        "llm_notice": llm_err,
    }


@router.put("/api/ai/specification/{project_id}")
def update_specification(
    project_id: int,
    payload: UpdateSpecRequest,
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
    next_ver = (latest_spec.version + 1) if latest_spec else 1
    db.add(ProjectSpecification(project_id=project.id, specification_json=payload.specification, version=next_ver))
    db.commit()
    return {"message": "Specification updated.", "version": next_ver, "specification": payload.specification}


@router.post("/api/ai/plan")
def plan_application(
    payload: PlanRequest,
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

    workflow = generate_workflow_from_spec(spec)
    schema_bundle = generate_database_schema(spec)
    api_bundle = generate_api_specifications(spec)
    wf_validation = validate_workflow(
        workflow,
        schema_data=schema_bundle["schema_json"],
        endpoints=api_bundle["endpoints"],
        auth_required=spec.get("auth_requirements", {}).get("enabled", True),
    )

    existing_wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
    if existing_wf:
        existing_wf.workflow_json = workflow
        existing_wf.validation_status = wf_validation["status"]
        existing_wf.validation_report = wf_validation
    else:
        db.add(
            Workflow(
                project_id=project.id,
                workflow_json=workflow,
                validation_status=wf_validation["status"],
                validation_report=wf_validation,
            )
        )
    project.status = "Planning"
    db.commit()

    return {
        "blueprint": {
            "frontend_architecture": {
                "framework": "Next.js 14 (React + TypeScript + Tailwind CSS)",
                "state_management": "Zustand + React Hook Form + Zod",
                "pages": spec.get("pages", []),
            },
            "backend_architecture": {
                "framework": "Python FastAPI + SQLAlchemy ORM + Pydantic",
                "auth_flow": "bcrypt password hashing -> JWT Bearer issuance -> RBAC dependency guard",
                "modules": ["models.py", "schemas.py", "security.py", "routes.py", "main.py"],
            },
            "database_schema": schema_bundle["schema_json"],
            "api_endpoints": api_bundle["endpoints"],
            "component_dependencies": api_bundle["dependencies"],
            "workflow": workflow,
            "workflow_validation": wf_validation,
        }
    }


def _background_generate_task(job_id: int, project_id: int, specification: Dict[str, Any], workflow_override: Any):
    db = SessionLocal()
    try:
        job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
        project = db.query(Project).filter(Project.id == project_id).first()
        if not job or not project:
            return
        job.status = "running"
        job.progress = 25
        job.current_step = "Synthesizing database schema & migrations"
        db.commit()

        job.progress = 60
        job.current_step = "Generating FastAPI endpoints, workflow & Next.js UI"
        db.commit()

        persist_full_generation(project, specification, db, workflow_override=workflow_override)

        job.status = "completed"
        job.progress = 100
        job.current_step = "Ready for Preview"
        db.commit()
    except Exception as exc:
        job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
        project = db.query(Project).filter(Project.id == project_id).first()
        if job:
            job.status = "failed"
            job.error_message = str(exc)
            job.current_step = "Failed"
        if project:
            project.status = "Failed"
        db.commit()
    finally:
        db.close()


@router.post("/api/ai/generate")
def generate_application(
    payload: GenerateRequest,
    background_tasks: BackgroundTasks,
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

    wf_override = payload.workflow
    if not wf_override:
        existing_wf = db.query(Workflow).filter(Workflow.project_id == project.id).first()
        if existing_wf:
            wf_override = existing_wf.workflow_json

    project.status = "Generating"
    job = GenerationJob(
        project_id=project.id,
        job_type="full_generation",
        status="running" if not payload.run_async else "queued",
        progress=10,
        current_step="Queued for generation" if payload.run_async else "Generating full-stack application",
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    if payload.run_async:
        background_tasks.add_task(_background_generate_task, job.id, project.id, spec, wf_override)
        return {"job_id": job.id, "status": job.status, "progress": job.progress}

    result = persist_full_generation(project, spec, db, workflow_override=wf_override)
    job.status = "completed"
    job.progress = 100
    job.current_step = "Completed"
    db.commit()

    return {
        "job_id": job.id,
        "status": "completed",
        "progress": 100,
        **result,
    }


@router.get("/api/ai/jobs/{job_id}")
def get_generation_job(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generation job not found.")
    get_owned_project(job.project_id, current_user, db)
    return {
        "id": job.id,
        "project_id": job.project_id,
        "job_type": job.job_type,
        "status": job.status,
        "progress": job.progress,
        "current_step": job.current_step,
        "error_message": job.error_message,
        "created_at": job.created_at.isoformat(),
        "updated_at": job.updated_at.isoformat(),
    }


@router.post("/api/ai/jobs/{job_id}/pause")
def pause_generation_job(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generation job not found.")
    get_owned_project(job.project_id, current_user, db)
    if job.status in {"completed", "failed", "cancelled"}:
        return {"id": job.id, "status": job.status, "message": f"Job is already {job.status}."}
    job.status = "paused"
    job.current_step = f"Paused ({job.progress}%)"
    db.commit()
    return {"id": job.id, "status": job.status, "progress": job.progress, "current_step": job.current_step}


@router.post("/api/ai/jobs/{job_id}/cancel")
def cancel_generation_job(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generation job not found.")
    project = get_owned_project(job.project_id, current_user, db)
    if job.status == "completed":
        return {"id": job.id, "status": job.status, "message": "Completed job cannot be cancelled."}
    job.status = "cancelled"
    job.current_step = "Cancelled by user"
    if project.status == "Generating":
        project.status = "Planning"
    db.commit()
    return {"id": job.id, "status": job.status, "current_step": job.current_step}


@router.post("/api/ai/jobs/{job_id}/retry")
def retry_generation_job(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = db.query(GenerationJob).filter(GenerationJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generation job not found.")
    project = get_owned_project(job.project_id, current_user, db)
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
    wf_row = db.query(Workflow).filter(Workflow.project_id == project.id).first()

    job.status = "running"
    job.progress = 20
    job.error_message = None
    job.current_step = "Retrying generation pipeline"
    db.commit()

    try:
        res = persist_full_generation(
            project,
            spec,
            db,
            workflow_override=wf_row.workflow_json if wf_row else None,
            change_summary=f"Retried generation job #{job.id}",
        )
        job.status = "completed"
        job.progress = 100
        job.current_step = "Retry completed cleanly"
        db.commit()
        return {"id": job.id, "status": job.status, "progress": 100, "current_step": job.current_step, **res}
    except Exception as exc:
        job.status = "failed"
        job.error_message = str(exc)[:300]
        job.current_step = "Retry failed"
        db.commit()
        raise HTTPException(status_code=500, detail="Retry failed cleanly; inspect job error message.")


def _redact_log_text(text: str) -> str:
    if not text:
        return ""
    import re
    cleaned = re.sub(r"(sk-[A-Za-z0-9]{10,}|AIza[0-9A-Za-z\-_]{15,}|ghp_[A-Za-z0-9]{15,}|Bearer\s+[A-Za-z0-9._\-]+)", lambda m: mask_secret(m.group(0)), text)
    return cleaned


@router.get("/api/projects/{project_id}/terminal-logs")
def get_project_terminal_logs(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Aggregate real sanitized engineering events for the Live AI Development Terminal."""
    project = get_owned_project(project_id, current_user, db)
    entries = []

    jobs = (
        db.query(GenerationJob)
        .filter(GenerationJob.project_id == project.id)
        .order_by(desc(GenerationJob.id))
        .limit(10)
        .all()
    )
    for j in jobs:
        entries.append(
            {
                "id": f"job-{j.id}",
                "timestamp": j.updated_at.isoformat(),
                "stage": "GenerationJob",
                "level": "error" if j.status == "failed" else ("warning" if j.status in {"paused", "cancelled"} else "info"),
                "message": _redact_log_text(f"Job #{j.id} ({j.job_type}) [{j.status} {j.progress}%]: {j.current_step}" + (f" | {j.error_message}" if j.error_message else "")),
                "job_id": j.id,
                "job_status": j.status,
            }
        )

    agent_runs = (
        db.query(AgentRun)
        .filter(AgentRun.project_id == project.id)
        .order_by(desc(AgentRun.id))
        .limit(5)
        .all()
    )
    for ar in agent_runs:
        for ag in (ar.agents_json or []):
            entries.append(
                {
                    "id": f"ag-{ar.id}-{ag.get('agent_id')}",
                    "timestamp": ar.created_at.isoformat(),
                    "stage": ag.get("name", "Agent"),
                    "level": "error" if ag.get("status") == "failed" else "success",
                    "message": _redact_log_text(f"[{ag.get('duration_ms', 0)}ms] {ag.get('summary', '')}"),
                }
            )

    test_runs = (
        db.query(TestRun)
        .filter(TestRun.project_id == project.id)
        .order_by(desc(TestRun.id))
        .limit(5)
        .all()
    )
    for tr in test_runs:
        entries.append(
            {
                "id": f"test-{tr.id}",
                "timestamp": tr.created_at.isoformat(),
                "stage": "QA Testing",
                "level": "error" if tr.failed_count > 0 else ("warning" if tr.warning_count > 0 else "success"),
                "message": f"TestRun #{tr.id}: {tr.passed_count} passed, {tr.failed_count} failed, {tr.warning_count} warnings ({tr.coverage_percent}% coverage)",
            }
        )

    sims = (
        db.query(SimulationRun)
        .filter(SimulationRun.project_id == project.id)
        .order_by(desc(SimulationRun.id))
        .limit(5)
        .all()
    )
    for sr in sims:
        entries.append(
            {
                "id": f"sim-{sr.id}",
                "timestamp": sr.created_at.isoformat(),
                "stage": "Digital Twin",
                "level": "error" if sr.status == "failed" else "info",
                "message": _redact_log_text(f"Simulation #{sr.id} [{sr.status}] ({sr.synthetic_users_count} synthetic users): {sr.scenario_text}"),
            }
        )

    deployments = (
        db.query(Deployment)
        .filter(Deployment.project_id == project.id)
        .order_by(desc(Deployment.id))
        .limit(5)
        .all()
    )
    for dp in deployments:
        entries.append(
            {
                "id": f"dep-{dp.id}",
                "timestamp": dp.updated_at.isoformat(),
                "stage": "Deployment",
                "level": "error" if dp.status == "failed" else "success",
                "message": _redact_log_text(f"Deploy v{dp.version_number} ({dp.provider}) -> {dp.status}"),
            }
        )

    entries.sort(key=lambda x: x["timestamp"], reverse=True)
    return {
        "project_id": project.id,
        "project_name": project.project_name,
        "jobs": [
            {
                "id": j.id,
                "job_type": j.job_type,
                "status": j.status,
                "progress": j.progress,
                "current_step": j.current_step,
                "error_message": j.error_message,
                "updated_at": j.updated_at.isoformat(),
            }
            for j in jobs
        ],
        "logs": entries[:60],
    }


@router.get("/api/workspace/agents")
def list_workspace_agents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Global Multi-Agent Control Center feed across all projects owned by current user."""
    projects = db.query(Project).filter(Project.user_id == current_user.id).order_by(desc(Project.updated_at)).all()
    project_ids = [p.id for p in projects]
    project_map = {p.id: p.project_name for p in projects}

    runs_out = []
    jobs_out = []
    if project_ids:
        agent_runs = (
            db.query(AgentRun)
            .filter(AgentRun.project_id.in_(project_ids))
            .order_by(desc(AgentRun.id))
            .limit(20)
            .all()
        )
        runs_out = [
            {
                "id": r.id,
                "project_id": r.project_id,
                "project_name": project_map.get(r.project_id, f"Project #{r.project_id}"),
                "execution_mode": r.execution_mode,
                "status": r.status,
                "agents": r.agents_json,
                "code_review": r.code_review_json,
                "completeness_score": r.completeness_score,
                "quality_score": r.quality_score,
                "created_at": r.created_at.isoformat(),
            }
            for r in agent_runs
        ]
        jobs = (
            db.query(GenerationJob)
            .filter(GenerationJob.project_id.in_(project_ids))
            .order_by(desc(GenerationJob.id))
            .limit(20)
            .all()
        )
        jobs_out = [
            {
                "id": j.id,
                "project_id": j.project_id,
                "project_name": project_map.get(j.project_id, f"Project #{j.project_id}"),
                "job_type": j.job_type,
                "status": j.status,
                "progress": j.progress,
                "current_step": j.current_step,
                "error_message": j.error_message,
                "updated_at": j.updated_at.isoformat(),
            }
            for j in jobs
        ]

    return {
        "projects": [{"id": p.id, "project_name": p.project_name, "status": p.status, "generation_mode": p.generation_mode} for p in projects],
        "agent_runs": runs_out,
        "jobs": jobs_out,
    }


@router.post("/api/ai/modify")
def modify_application(
    payload: ModifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(payload.project_id, current_user, db)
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

    plan = analyze_modification_request(payload.instruction, spec, project.design_preferences or {})
    if payload.preview_only:
        return {"preview_only": True, "change_plan": plan}

    applied = apply_modification_plan(plan, spec, project.design_preferences or {})
    project.design_preferences = applied["design_preferences"]
    if applied["specification"].get("app_name"):
        project.project_name = applied["specification"]["app_name"]
    if applied["specification"].get("purpose"):
        project.description = applied["specification"]["purpose"]
    gen_res = apply_targeted_modification(
        project,
        applied["specification"],
        plan,
        db,
        change_summary=f"AI Edit: {plan['change_summary']}",
    )
    return {
        "preview_only": False,
        "change_plan": plan,
        "generation": gen_res,
    }


@router.post("/api/ai/chat")
async def ai_chat(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(payload.project_id, current_user, db)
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

    plan = analyze_modification_request(payload.message, spec, project.design_preferences or {})
    applied_result = None

    if payload.apply_changes:
        applied = apply_modification_plan(plan, spec, project.design_preferences or {})
        project.design_preferences = applied["design_preferences"]
        if applied["specification"].get("app_name"):
            project.project_name = applied["specification"]["app_name"]
        if applied["specification"].get("purpose"):
            project.description = applied["specification"]["purpose"]
        applied_result = apply_targeted_modification(
            project,
            applied["specification"],
            plan,
            db,
            change_summary=f"AI Chat: {plan['change_summary']}",
        )
        preserved = ", ".join(applied_result.get("preserved_layers", []))
        assistant_msg = (
            f"Applied targeted changes to {project.project_name} (Version {applied_result['version']}): "
            f"{plan['change_summary']}. Affected: {', '.join(plan['affected_areas'])}. "
            f"Preserved untouched: {preserved}."
        )
    else:
        assistant_msg = (
            f"Modification plan prepared for {project.project_name}:\n"
            f"- Summary: {plan['change_summary']}\n"
            f"- Affected areas: {', '.join(plan['affected_areas'])}\n"
            f"Click 'Apply Plan' to update the database, APIs, workflow, and live preview."
        )

    conv = AIConversation(
        project_id=project.id,
        user_message=payload.message,
        assistant_response=assistant_msg,
        change_plan_json=plan,
        applied=payload.apply_changes,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)

    return {
        "id": conv.id,
        "user_message": conv.user_message,
        "assistant_response": conv.assistant_response,
        "change_plan": plan,
        "applied": conv.applied,
        "generation": applied_result,
        "created_at": conv.created_at.isoformat(),
    }


@router.get("/api/projects/{project_id}/chat-history")
def get_chat_history(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    rows = (
        db.query(AIConversation)
        .filter(AIConversation.project_id == project.id)
        .order_by(AIConversation.created_at.asc())
        .all()
    )
    return [
        {
            "id": r.id,
            "user_message": r.user_message,
            "assistant_response": r.assistant_response,
            "change_plan": r.change_plan_json,
            "applied": r.applied,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/api/projects/{project_id}/intelligence")
def get_project_intelligence(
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
    latest_test = db.query(TestRun).filter(TestRun.project_id == project.id).order_by(desc(TestRun.id)).first()

    intel = compute_health_and_intelligence(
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
        latest_test={"failed_count": latest_test.failed_count, "passed_count": latest_test.passed_count} if latest_test else None,
    )
    project.health_score = intel["health_score"]
    db.commit()
    return intel


@router.get("/api/projects/{project_id}/versions/compare")
def compare_versions(
    project_id: int,
    v1: int,
    v2: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    row1 = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.project_id == project.id, ProjectVersion.version_number == v1)
        .first()
    )
    row2 = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.project_id == project.id, ProjectVersion.version_number == v2)
        .first()
    )
    if not row1 or not row2:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or both requested versions were not found.")
    return compare_project_versions(row1, row2)


@router.post("/api/projects/{project_id}/rollback")
def rollback_version(
    project_id: int,
    payload: RollbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    target = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.project_id == project.id, ProjectVersion.version_number == payload.version_number)
        .first()
    )
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Version {payload.version_number} not found.")

    snapshot = target.snapshot_json or {}
    spec = snapshot.get("specification")
    if not spec:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Version snapshot is empty.")

    if snapshot.get("design_preferences"):
        project.design_preferences = snapshot["design_preferences"]
    if spec.get("app_name"):
        project.project_name = spec["app_name"]
    if spec.get("purpose"):
        project.description = spec["purpose"]

    res = persist_full_generation(
        project,
        spec,
        db,
        workflow_override=snapshot.get("workflow"),
        change_summary=f"Rolled back to Version {payload.version_number}",
    )
    return {"message": f"Rolled back to Version {payload.version_number}", **res}
