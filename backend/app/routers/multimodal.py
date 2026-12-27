import json
import httpx
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import enforce_rate_limit, get_current_user, sanitize_text
from app.models.models import (
    AgentRun,
    GeneratedArtifact,
    GenerationJob,
    MultimodalInput,
    Project,
    ProjectSpecification,
    User,
)
from app.routers.projects import get_owned_project
from app.schemas.ai import (
    MultimodalGenerateRequest,
    ScreenshotAnalyzeRequest,
    SectionRegenerateRequest,
    VoiceAnalyzeRequest,
)
from app.services.conversational_editor import analyze_modification_request, apply_modification_plan
from app.services.llm_client import resolve_llm_config
from app.services.multi_agent_orchestrator import run_multi_agent_pipeline
from app.services.multimodal_vision import (
    analyze_screenshots,
    analyze_voice_transcript,
    compare_visual_reference,
    validate_image_data_url,
)
from app.services.orchestrator import apply_targeted_modification

router = APIRouter(tags=["Multimodal & Multi-Agent"], dependencies=[Depends(enforce_rate_limit)])


@router.post("/api/multimodal/analyze-screenshot")
async def analyze_screenshot_endpoint(
    payload: ScreenshotAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        shots = [s.model_dump() for s in payload.screenshots]
        analysis = await analyze_screenshots(
            screenshots=shots,
            prompt=payload.prompt,
            app_type=payload.app_type,
            design_style=payload.design_style,
            user=current_user,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    if payload.project_id:
        project = get_owned_project(payload.project_id, current_user, db)
        for shot in shots:
            _, mime, _, _ = validate_image_data_url(shot["data_url"])
            db.add(
                MultimodalInput(
                    project_id=project.id,
                    input_type="screenshot",
                    filename=sanitize_text(shot.get("filename", "screenshot.png")),
                    mime_type=mime,
                    image_data_url=shot["data_url"],
                    analysis_json=analysis,
                )
            )
        db.commit()

    return analysis


@router.post("/api/multimodal/analyze-voice")
def analyze_voice_endpoint(
    payload: VoiceAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = analyze_voice_transcript(
        transcript_text=payload.transcript,
        app_type=payload.app_type,
        design_preferences=payload.design_preferences,
    )
    if payload.project_id:
        project = get_owned_project(payload.project_id, current_user, db)
        db.add(
            MultimodalInput(
                project_id=project.id,
                input_type="voice",
                transcript_text=result["transcript"],
                analysis_json=result["summary"],
            )
        )
        db.commit()
    return result


@router.post("/api/multimodal/transcribe")
async def transcribe_audio_endpoint(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    """
    Optional server-side Whisper transcription when an OpenAI-compatible API key is configured.
    Falls back with a clear notice directing to browser speech recognition or text editing.
    """
    api_key, base_url, _, _ = resolve_llm_config(current_user)
    if not api_key:
        return {
            "configured": False,
            "transcript": "",
            "message": "Server speech-to-text requires an OpenAI API key. Use live browser microphone transcription or type/edit the transcript directly.",
        }

    audio_bytes = await file.read()
    if len(audio_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Audio file exceeds 10 MB limit.")

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                f"{base_url}/audio/transcriptions",
                headers={"Authorization": f"Bearer {api_key}"},
                files={"file": (file.filename or "audio.webm", audio_bytes, file.content_type or "audio/webm")},
                data={"model": "whisper-1"},
            )
            if resp.status_code != 200:
                return {
                    "configured": True,
                    "transcript": "",
                    "message": f"Transcription endpoint returned HTTP {resp.status_code}; use browser voice or manual transcript.",
                }
            return {"configured": True, "transcript": resp.json().get("text", ""), "message": "Transcribed via Whisper."}
    except Exception as exc:
        return {"configured": True, "transcript": "", "message": f"Transcription unavailable: {exc}"}


@router.post("/api/multimodal/generate")
async def multimodal_generate_endpoint(
    payload: MultimodalGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    combined_parts = []
    if payload.prompt.strip():
        combined_parts.append(payload.prompt.strip())
    if payload.voice_transcript and payload.voice_transcript.strip():
        combined_parts.append(f"Voice Requirements:\n{payload.voice_transcript.strip()}")

    vision_analysis = None
    if payload.screenshots:
        try:
            shots = [s.model_dump() for s in payload.screenshots]
            vision_analysis = await analyze_screenshots(
                screenshots=shots,
                prompt="\n".join(combined_parts),
                app_type=payload.app_type,
                design_style=(payload.design_preferences or {}).get("theme", "aurora-glass"),
                user=current_user,
            )
            if not combined_parts:
                combined_parts.append(vision_analysis["inferred_description"])
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    full_prompt = "\n\n".join(combined_parts).strip()
    if len(full_prompt) < 10:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide a text prompt, voice transcript, or reference screenshot (min 10 chars total).",
        )

    if payload.project_id:
        project = get_owned_project(payload.project_id, current_user, db)
        project.generation_mode = payload.generation_mode
        if payload.design_preferences:
            merged = dict(project.design_preferences or {})
            merged.update(payload.design_preferences)
            project.design_preferences = merged
        if payload.tech_stack:
            project.tech_stack = payload.tech_stack
    else:
        derived_name = (
            payload.project_name
            or (payload.specification_override or {}).get("app_name")
            or " ".join(full_prompt.split()[:4])
        )
        project = Project(
            user_id=current_user.id,
            project_name=sanitize_text(derived_name)[:160],
            description=sanitize_text(full_prompt),
            app_type=payload.app_type,
            generation_mode=payload.generation_mode,
            tech_stack=payload.tech_stack or {},
            status="Generating",
            design_preferences=payload.design_preferences
            or {
                "theme": "accenture-corporate-blue",
                "accent_color": "#A100FF",
                "secondary_color": "#0070AD",
                "highlight_color": "#00D4FF",
                "layout": "sidebar-dashboard",
                "card_style": "glassmorphism",
                "button_style": "sharp-tech",
            },
            auth_config=payload.auth_requirements or {"enabled": True, "jwt": True},
            database_preference=payload.database_preference,
            external_apis_enabled=payload.external_apis_needed,
        )
        db.add(project)
        db.flush()

    # Save multimodal input artifacts for visual comparison & history
    if payload.voice_transcript and payload.voice_transcript.strip():
        db.add(
            MultimodalInput(
                project_id=project.id,
                input_type="voice",
                transcript_text=sanitize_text(payload.voice_transcript),
                analysis_json={"length": len(payload.voice_transcript)},
            )
        )
    if payload.screenshots and vision_analysis:
        for shot in payload.screenshots:
            _, mime, _, _ = validate_image_data_url(shot.data_url)
            db.add(
                MultimodalInput(
                    project_id=project.id,
                    input_type="screenshot",
                    filename=sanitize_text(shot.filename),
                    mime_type=mime,
                    image_data_url=shot.data_url,
                    analysis_json=vision_analysis,
                )
            )
    db.commit()
    db.refresh(project)

    result = await run_multi_agent_pipeline(
        project=project,
        prompt=full_prompt,
        db=db,
        vision_analysis=vision_analysis,
        specification_override=payload.specification_override,
        workflow_override=payload.workflow_override,
        tech_stack_override=payload.tech_stack,
        execution_mode=payload.generation_mode,
    )

    job = GenerationJob(
        project_id=project.id,
        job_type=f"multimodal_{payload.generation_mode}",
        status="completed",
        progress=100,
        current_step=f"9-Agent pipeline completed (Quality {result.get('quality_score', 0)}%)",
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    return {
        "project_id": project.id,
        "project_name": project.project_name,
        "job_id": job.id,
        "vision_analysis": vision_analysis,
        **result,
    }


@router.get("/api/projects/{project_id}/multimodal")
def get_project_multimodal_overview(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = get_owned_project(project_id, current_user, db)
    inputs = (
        db.query(MultimodalInput)
        .filter(MultimodalInput.project_id == project.id)
        .order_by(desc(MultimodalInput.id))
        .all()
    )
    agent_runs = (
        db.query(AgentRun)
        .filter(AgentRun.project_id == project.id)
        .order_by(desc(AgentRun.id))
        .limit(10)
        .all()
    )
    ui_art = (
        db.query(GeneratedArtifact)
        .filter(GeneratedArtifact.project_id == project.id, GeneratedArtifact.artifact_name == "ui_spec.json")
        .first()
    )
    ui_spec = None
    if ui_art:
        try:
            ui_spec = json.loads(ui_art.artifact_content)
        except Exception:
            ui_spec = None

    latest_screenshot = next((i for i in inputs if i.input_type == "screenshot"), None)
    visual_comparison = compare_visual_reference(
        latest_screenshot.analysis_json if latest_screenshot else None,
        ui_spec,
    )

    return {
        "generation_mode": project.generation_mode,
        "tech_stack": project.tech_stack or {},
        "screenshots": [
            {
                "id": i.id,
                "filename": i.filename,
                "mime_type": i.mime_type,
                "image_data_url": i.image_data_url,
                "analysis": i.analysis_json,
                "created_at": i.created_at.isoformat(),
            }
            for i in inputs
            if i.input_type == "screenshot"
        ],
        "voice_transcripts": [
            {
                "id": i.id,
                "transcript_text": i.transcript_text,
                "analysis": i.analysis_json,
                "created_at": i.created_at.isoformat(),
            }
            for i in inputs
            if i.input_type == "voice"
        ],
        "visual_comparison": visual_comparison,
        "agent_runs": [
            {
                "id": a.id,
                "execution_mode": a.execution_mode,
                "status": a.status,
                "agents": a.agents_json,
                "code_review": a.code_review_json,
                "completeness_score": a.completeness_score,
                "quality_score": a.quality_score,
                "created_at": a.created_at.isoformat(),
            }
            for a in agent_runs
        ],
    }


@router.post("/api/projects/{project_id}/regenerate-section")
def regenerate_selected_section(
    project_id: int,
    payload: SectionRegenerateRequest,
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
    if not latest_spec:
        raise HTTPException(status_code=404, detail="Project specification not found.")

    spec = latest_spec.specification_json
    plan = analyze_modification_request(payload.instruction, spec, project.design_preferences or {})
    applied = apply_modification_plan(plan, spec, project.design_preferences or {})
    project.design_preferences = applied["design_preferences"]
    res = apply_targeted_modification(
        project,
        applied["specification"],
        plan,
        db,
        change_summary=f"Section Regenerate ({payload.section}): {plan['change_summary']}",
    )
    return {"section": payload.section, "change_plan": plan, "generation": res}
