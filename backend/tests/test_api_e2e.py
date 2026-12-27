import os
import zipfile
import io
import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///./test_idea2app.db"
os.environ["APP_ENV"] = "testing"

from app.core.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


client = TestClient(app)


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"


def test_full_end_to_end_user_journey():
    # 1. Register User A
    reg_res = client.post(
        "/api/auth/register",
        json={
            "name": "Ranjith Kumar",
            "email": "ranjith@example.com",
            "password": "SecurePassword123!",
            "workspace_name": "Campus Studio",
        },
    )
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    token_a = reg_data["access_token"]
    verify_token = reg_data["verification_token_preview"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # 2. Verify Email
    ver_res = client.post("/api/auth/verify-email", json={"token": verify_token})
    assert ver_res.status_code == 200
    assert ver_res.json()["is_verified"] is True

    # 3. Forgot & Reset Password
    fp_res = client.post("/api/auth/forgot-password", json={"email": "ranjith@example.com"})
    assert fp_res.status_code == 200
    reset_token = fp_res.json()["reset_token_preview"]
    rp_res = client.post(
        "/api/auth/reset-password",
        json={"token": reset_token, "new_password": "NewSecurePassword123!"},
    )
    assert rp_res.status_code == 200

    # 4. Login with new password
    login_res = client.post(
        "/api/auth/login",
        json={"email": "ranjith@example.com", "password": "NewSecurePassword123!"},
    )
    assert login_res.status_code == 200
    token_a = login_res.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # 5. Create Project
    proj_res = client.post(
        "/api/projects",
        headers=headers_a,
        json={
            "project_name": "CampusFlow Student System",
            "description": "Create a student management application where students can register, upload their resumes, track attendance, view marks, and download certificates. Faculty manage attendance and marks.",
            "app_type": "Full-Stack Web App",
            "database_preference": "PostgreSQL",
            "external_apis_enabled": True,
        },
    )
    assert proj_res.status_code == 201
    project_id = proj_res.json()["id"]

    # 6. Ownership isolation check (Register User B and verify User B cannot read User A's project)
    reg_b = client.post(
        "/api/auth/register",
        json={"name": "Other User", "email": "other@example.com", "password": "OtherPassword123!"},
    )
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}
    forbidden = client.get(f"/api/projects/{project_id}", headers=headers_b)
    assert forbidden.status_code == 403

    # 7. Clarify & Analyze Requirements
    clarify = client.post("/api/ai/clarify", headers=headers_a, json={"prompt": "Build an app for a bakery"})
    assert clarify.status_code == 200
    assert clarify.json()["needs_clarification"] is True

    analyze = client.post(
        "/api/ai/analyze",
        headers=headers_a,
        json={
            "project_id": project_id,
            "prompt": proj_res.json()["description"],
            "external_apis_needed": True,
        },
    )
    assert analyze.status_code == 200
    spec = analyze.json()["specification"]
    assert spec["app_name"] == "CampusFlow Student System"
    assert any(e["name"] == "students" for e in spec["data_entities"])

    # 8. Plan Application & Validate Workflow
    plan = client.post("/api/ai/plan", headers=headers_a, json={"project_id": project_id, "specification": spec})
    assert plan.status_code == 200
    wf = plan.json()["blueprint"]["workflow"]
    assert plan.json()["blueprint"]["workflow_validation"]["valid"] is True

    # 9. Generate Full-Stack App
    gen = client.post("/api/ai/generate", headers=headers_a, json={"project_id": project_id, "specification": spec, "workflow": wf})
    assert gen.status_code == 200
    assert gen.json()["artifacts_count"] >= 6
    assert gen.json()["endpoints_count"] >= 10

    job_id = gen.json()["job_id"]
    job_res = client.get(f"/api/ai/jobs/{job_id}", headers=headers_a)
    assert job_res.status_code == 200
    assert job_res.json()["status"] == "completed"

    # 10. Interactive Preview Sandbox CRUD + Upload
    create_rec = client.post(
        f"/api/projects/{project_id}/preview",
        headers=headers_a,
        json={
            "action_type": "create",
            "entity": "students",
            "payload": {"register_number": "CS2026099", "name": "Elena Vance", "department": "Computer Science", "semester": 6},
        },
    )
    assert create_rec.status_code == 200
    assert any(r["register_number"] == "CS2026099" for r in create_rec.json()["items"])

    upload_rec = client.post(
        f"/api/projects/{project_id}/preview",
        headers=headers_a,
        json={"action_type": "upload", "payload": {"filename": "elena_resume.pdf", "size": "210 KB"}},
    )
    assert upload_rec.status_code == 200
    assert len(upload_rec.json()["uploads"]) == 1

    # 11. Run Automated Tests & Intelligence
    test_res = client.post(f"/api/projects/{project_id}/test", headers=headers_a)
    assert test_res.status_code == 200
    assert test_res.json()["summary"]["failed"] == 0

    intel_res = client.get(f"/api/projects/{project_id}/intelligence", headers=headers_a)
    assert intel_res.status_code == 200
    assert intel_res.json()["health_score"] >= 80

    # 12. Conversational Modification + Version Rollback
    chat_preview = client.post(
        "/api/ai/chat",
        headers=headers_a,
        json={"project_id": project_id, "message": "Add an announcements page so admins can post updates", "apply_changes": False},
    )
    assert chat_preview.status_code == 200
    assert chat_preview.json()["applied"] is False

    chat_apply = client.post(
        "/api/ai/chat",
        headers=headers_a,
        json={"project_id": project_id, "message": "Add an announcements page so admins can post updates", "apply_changes": True},
    )
    assert chat_apply.status_code == 200
    assert chat_apply.json()["applied"] is True
    assert chat_apply.json()["generation"]["version"] == 2

    # 12b. Conversational UI/UX Theme Edit (dark glassmorphism + modern font)
    theme_chat = client.post(
        "/api/ai/chat",
        headers=headers_a,
        json={"project_id": project_id, "message": "Apply a dark glassmorphism theme with Space Grotesk font and bento layout", "apply_changes": True},
    )
    assert theme_chat.status_code == 200
    assert theme_chat.json()["change_plan"]["actions"][0]["preferences"]["theme"] == "aurora-glass"
    assert theme_chat.json()["change_plan"]["actions"][0]["preferences"]["layout"] == "bento-grid"
    assert theme_chat.json()["change_plan"]["actions"][0]["preferences"]["font"] == "Space Grotesk"

    # 12c. Conversational Website Text, Custom Page, Column, and Banner Edits
    text_edit = client.post(
        "/api/ai/chat",
        headers=headers_a,
        json={"project_id": project_id, "message": "Change website title to EduPulse Portal", "apply_changes": True},
    )
    assert text_edit.status_code == 200
    assert "database_schema" in text_edit.json()["generation"]["preserved_layers"]
    assert "frontend_spec" in text_edit.json()["generation"]["targeted_layers"]

    custom_page_edit = client.post(
        "/api/ai/chat",
        headers=headers_a,
        json={"project_id": project_id, "message": "Add an Events page with title, event_date, location", "apply_changes": True},
    )
    assert custom_page_edit.status_code == 200

    banner_edit = client.post(
        "/api/ai/chat",
        headers=headers_a,
        json={"project_id": project_id, "message": "Add a notice banner saying Spring Semester Registration Open", "apply_changes": True},
    )
    assert banner_edit.status_code == 200

    detail_after_edits = client.get(f"/api/projects/{project_id}", headers=headers_a)
    assert detail_after_edits.status_code == 200
    assert detail_after_edits.json()["project_name"] == "EduPulse Portal"
    ui_spec_art = next(a for a in detail_after_edits.json()["artifacts"] if a["artifact_name"] == "ui_spec.json")
    assert "EduPulse Portal" in ui_spec_art["artifact_content"]
    assert "/events" in ui_spec_art["artifact_content"]
    assert "Spring Semester Registration Open" in ui_spec_art["artifact_content"]

    # 12d. Full Design & Props Update (custom props + density + radius + shadow + colors)
    design_res = client.post(
        "/api/ai/frontend",
        headers=headers_a,
        json={
            "project_id": project_id,
            "app_name": "CampusCustom",
            "hero_title": "Welcome CampusCustom",
            "tagline": "Tailored UI/UX",
            "design_preferences": {
                "theme": "sunset-coral",
                "accent_color": "#f43f5e",
                "secondary_color": "#f59e0b",
                "density": "spacious",
                "border_radius": "pill",
                "shadow_glow": "neon-glow",
                "background_effect": "tech-grid",
                "striped_tables": True,
                "footer_text": "CampusCustom © 2026",
            },
        },
    )
    assert design_res.status_code == 200
    ui_theme = design_res.json()["ui_spec"]["theme"]
    assert ui_theme["mode"] == "sunset-coral"
    assert ui_theme["density"] == "spacious"
    assert ui_theme["border_radius"] == "pill"
    assert ui_theme["shadow_glow"] == "neon-glow"
    assert ui_theme["background_effect"] == "tech-grid"
    assert ui_theme["striped_tables"] is True
    assert design_res.json()["ui_spec"]["footer_text"] == "CampusCustom © 2026"
    assert design_res.json()["ui_spec"]["hero_title"] == "Welcome CampusCustom"

    # 12e. Version Comparison (v1 vs v5)
    diff_res = client.get(f"/api/projects/{project_id}/versions/compare?v1=1&v2=5", headers=headers_a)
    assert diff_res.status_code == 200
    assert diff_res.json()["app_name"]["to"] == "EduPulse Portal"
    assert "events" in diff_res.json()["entities_added"]

    rollback_res = client.post(f"/api/projects/{project_id}/rollback", headers=headers_a, json={"version_number": 1})
    assert rollback_res.status_code == 200
    assert rollback_res.json()["version"] == 7

    # 13. Integrations Hub
    integ_res = client.post(
        f"/api/projects/{project_id}/integrations",
        headers=headers_a,
        json={
            "provider": "email",
            "display_name": "Campus SMTP",
            "configuration_reference": {"from_email": "noreply@campus.edu"},
            "secrets": {"api_key": "secret-smtp-key-123"},
        },
    )
    assert integ_res.status_code == 201
    assert integ_res.json()["has_secrets"] is True

    # 14. Export ZIP & Verify Contents
    zip_res = client.post(f"/api/projects/{project_id}/export", headers=headers_a)
    assert zip_res.status_code == 200
    zf = zipfile.ZipFile(io.BytesIO(zip_res.content))
    names = zf.namelist()
    assert "docker-compose.yml" in names
    assert "database/schema.sql" in names
    assert "backend/app/main.py" in names
    assert "frontend/src/app/dashboard/page.tsx" in names

    # 15. Deploy / Publish Standalone Website & Test Published Endpoints
    dep_res = client.post(
        f"/api/projects/{project_id}/deploy",
        headers=headers_a,
        json={"provider": "idea2app-sandbox", "env_config": {"APP_MODE": "preview"}},
    )
    assert dep_res.status_code == 200
    assert dep_res.json()["status"] == "live"
    assert f"/published/{project_id}" in dep_res.json()["deployment_url"]

    # Public visitor (no auth header) can view & interact with the published website
    pub_site = client.get(f"/api/published/{project_id}")
    assert pub_site.status_code == 200
    assert pub_site.json()["ui_spec"]["app_name"] == "CampusFlow Student System"

    pub_action = client.post(
        f"/api/published/{project_id}/action",
        json={"action_type": "update", "entity": "students", "record_id": 1, "payload": {"department": "AI & Data Science"}},
    )
    assert pub_action.status_code == 200
    assert pub_action.json()["record"]["department"] == "AI & Data Science"

    # 16. Security Audit, Requirement Verification, Self-Healing Agent & Enriched Dashboard
    sec_res = client.get(f"/api/projects/{project_id}/security-audit", headers=headers_a)
    assert sec_res.status_code == 200
    assert sec_res.json()["security_score"] >= 80
    assert sec_res.json()["failed_count"] == 0

    intel_verified = client.get(f"/api/projects/{project_id}/intelligence", headers=headers_a)
    assert intel_verified.status_code == 200
    req_ver = intel_verified.json()["requirement_verification"]
    assert req_ver["total"] >= 1
    assert req_ver["implemented_count"] >= 1

    # Inject a real Python syntax error into backend/app/routes.py and verify Self-Healing Agent repairs it
    from app.core.database import SessionLocal
    from app.models.models import GeneratedArtifact
    db_sess = SessionLocal()
    broken_art = db_sess.query(GeneratedArtifact).filter(
        GeneratedArtifact.project_id == project_id,
        GeneratedArtifact.artifact_name == "backend/app/routes.py",
    ).first()
    broken_art.artifact_content = "def broken(:\n    pass"
    db_sess.commit()
    db_sess.close()

    fail_test = client.post(f"/api/projects/{project_id}/test", headers=headers_a)
    assert fail_test.status_code == 200
    assert fail_test.json()["summary"]["failed"] >= 1

    heal_res = client.post(f"/api/projects/{project_id}/self-heal", headers=headers_a, json={"apply_patch": True})
    assert heal_res.status_code == 200
    assert heal_res.json()["patched"] is True
    assert heal_res.json()["attempts_executed"] >= 1
    assert heal_res.json()["test_run"]["summary"]["failed"] == 0

    proj_list = client.get("/api/projects", headers=headers_a)
    assert proj_list.status_code == 200
    assert proj_list.json()[0]["workflow_status"] == "valid"
    assert proj_list.json()[0]["test_summary"]["failed"] == 0
    assert proj_list.json()[0]["latest_version"] >= 7

    # 17. Dashboard stats
    stats_res = client.get("/api/projects/stats/dashboard", headers=headers_a)
    assert stats_res.status_code == 200
    assert stats_res.json()["total_applications"] == 1
    assert stats_res.json()["published_count"] == 1

    # 18. Multimodal: Screenshot-to-App, Voice-to-App, 9-Agent Pipeline, Visual Comparison & Digital Twin
    tiny_png_b64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="

    shot_res = client.post(
        "/api/multimodal/analyze-screenshot",
        headers=headers_a,
        json={
            "screenshots": [{"filename": "ref-ui.png", "data_url": tiny_png_b64}],
            "prompt": "SaaS analytics dashboard with sidebar, cards, and user table",
            "app_type": "saas",
            "design_style": "aurora-glass",
        },
    )
    assert shot_res.status_code == 200
    assert len(shot_res.json()["images"]) == 1
    assert "suggested_specification" in shot_res.json()

    voice_res = client.post(
        "/api/multimodal/analyze-voice",
        headers=headers_a,
        json={
            "transcript": "Create a hospital appointment booking app with patient portal, doctor schedule, attendance, and database storage",
            "app_type": "web",
        },
    )
    assert voice_res.status_code == 200
    assert "extracted_specification" in voice_res.json()
    assert len(voice_res.json()["extracted_specification"]["pages"]) >= 2

    mm_gen_res = client.post(
        "/api/multimodal/generate",
        headers=headers_a,
        json={
            "project_name": "MedPulse Multimodal",
            "generation_mode": "multimodal",
            "prompt": "Hospital appointment booking platform with doctor dashboard and patient intake",
            "voice_transcript": "Include appointment reminders and patient medical history records",
            "screenshots": [{"filename": "clinic-ui.png", "data_url": tiny_png_b64}],
            "tech_stack": {"frontend": "Next.js", "backend": "FastAPI", "database": "PostgreSQL"},
        },
    )
    assert mm_gen_res.status_code == 200
    mm_body = mm_gen_res.json()
    mm_project_id = mm_body["project_id"]
    assert len(mm_body["agents"]) == 9
    assert mm_body["completeness_score"] >= 40
    assert mm_body["quality_score"] >= 40
    assert mm_body["code_review"]["files_reviewed"] >= 3

    mm_overview = client.get(f"/api/projects/{mm_project_id}/multimodal", headers=headers_a)
    assert mm_overview.status_code == 200
    assert mm_overview.json()["generation_mode"] == "multimodal"
    assert len(mm_overview.json()["screenshots"]) == 1
    assert mm_overview.json()["visual_comparison"]["has_reference"] is True
    assert mm_overview.json()["visual_comparison"]["similarity_score"] >= 1

    regen_res = client.post(
        f"/api/projects/{mm_project_id}/regenerate-section",
        headers=headers_a,
        json={"section": "theme", "instruction": "Apply aurora glassmorphism theme and cyan accent"},
    )
    assert regen_res.status_code == 200
    assert regen_res.json()["section"] == "theme"

    sim_res = client.post(
        f"/api/projects/{mm_project_id}/simulate",
        headers=headers_a,
        json={
            "scenario": "Simulate 100 patients logging in and submitting appointment records",
            "synthetic_users_count": 100,
        },
    )
    assert sim_res.status_code == 200
    assert sim_res.json()["summary"]["total_steps"] >= 3
    assert "synthetic" in sim_res.json()["simulation_notice"].lower()

    neg_sim_res = client.post(
        f"/api/projects/{mm_project_id}/simulate",
        headers=headers_a,
        json={
            "scenario": "Simulate invalid login attempts and check the application's response.",
            "synthetic_users_count": 5,
        },
    )
    assert neg_sim_res.status_code == 200
    assert neg_sim_res.json()["summary"]["total_steps"] >= 2

    sim_list = client.get(f"/api/projects/{mm_project_id}/simulations", headers=headers_a)
    assert sim_list.status_code == 200
    assert len(sim_list.json()) >= 1

    enriched_list = client.get("/api/projects", headers=headers_a)
    assert enriched_list.status_code == 200
    mm_item = next(item for item in enriched_list.json() if item["id"] == mm_project_id)
    assert mm_item["generation_mode"] == "multimodal"
    assert mm_item["agents_count"] == 9
    assert mm_item["quality_score"] >= 40
    assert mm_item["simulation_status"] in {"passed", "failed", "warnings"}

    # 19. AI Quality & Verification Panel, Live Terminal Logs, Job Retry & Global Agent Workspace
    qual_res = client.get(f"/api/projects/{mm_project_id}/quality", headers=headers_a)
    assert qual_res.status_code == 200
    assert len(qual_res.json()["checks"]) == 8
    assert qual_res.json()["security_score"] >= 80
    assert qual_res.json()["tests_executed"] is True

    term_res = client.get(f"/api/projects/{mm_project_id}/terminal-logs", headers=headers_a)
    assert term_res.status_code == 200
    assert len(term_res.json()["jobs"]) >= 1
    assert len(term_res.json()["logs"]) >= 5

    mm_job_id = mm_body["job_id"]
    retry_res = client.post(f"/api/ai/jobs/{mm_job_id}/retry", headers=headers_a)
    assert retry_res.status_code == 200
    assert retry_res.json()["status"] == "completed"

    ws_agents = client.get("/api/workspace/agents", headers=headers_a)
    assert ws_agents.status_code == 200
    assert len(ws_agents.json()["agent_runs"]) >= 1
    assert len(ws_agents.json()["jobs"]) >= 2

    final_stats = client.get("/api/projects/stats/dashboard", headers=headers_a)
    assert final_stats.status_code == 200
    assert final_stats.json()["verified_count"] >= 2
    assert final_stats.json()["agent_runs_count"] >= 1
    assert final_stats.json()["mode_breakdown"]["multimodal"] >= 1

    # 20. Premium UI Themes, 13 Named Color Swatches, AI Theme Recommender & Generated CSS Tokens
    themes_res = client.get("/api/ai/themes")
    assert themes_res.status_code == 200
    assert len(themes_res.json()["themes"]) >= 21
    assert any(t["id"] == "dark-aurora-saas" and t["name"] == "Dark Aurora SaaS – Neon Violet Glass UI" for t in themes_res.json()["themes"])
    assert len(themes_res.json()["named_colors"]) == 13

    dark_aurora_res = client.post(
        "/api/ai/frontend",
        headers=headers_a,
        json={
            "project_id": project_id,
            "design_preferences": {
                "theme": "dark-aurora-saas",
                "accent_color": "#8B5CF6",
                "secondary_color": "#A855F7",
                "highlight_color": "#C084FC",
                "glass_opacity": 80,
            },
        },
    )
    assert dark_aurora_res.status_code == 200
    assert dark_aurora_res.json()["ui_spec"]["theme"]["mode"] == "dark-aurora-saas"
    da_det = client.get(f"/api/projects/{project_id}", headers=headers_a)
    da_css = next(a for a in da_det.json()["artifacts"] if a["artifact_name"] == "frontend/src/app/globals.css")
    assert "--app-bg: #0B0B10;" in da_css["artifact_content"]
    assert "--app-sidebar-bg: #13131B;" in da_css["artifact_content"]
    assert "--app-success: #A3E635;" in da_css["artifact_content"]

    for domain_prompt, expected_theme in [
        ("Student Management System with attendance and grades", "modern-saas-dashboard"),
        ("AI Agent Platform for autonomous workflows", "futuristic-ai-workspace"),
        ("Banking Application with treasury and accounts", "accenture-corporate-blue"),
        ("Gaming Platform for live esports tournaments", "cyberpunk-neon"),
        ("Portfolio Website for a creative photographer", "apple-minimalism"),
    ]:
        rec_res = client.post("/api/ai/recommend-theme", headers=headers_a, json={"prompt": domain_prompt})
        assert rec_res.status_code == 200
        assert rec_res.json()["recommended_theme_id"] == expected_theme

    apply_20_res = client.post(
        "/api/ai/frontend",
        headers=headers_a,
        json={
            "project_id": project_id,
            "design_preferences": {
                "theme": "accenture-corporate-blue",
                "accent_color": "#A100FF",
                "secondary_color": "#0070AD",
                "highlight_color": "#00D4FF",
                "glass_opacity": 82,
            },
        },
    )
    assert apply_20_res.status_code == 200
    t_out = apply_20_res.json()["ui_spec"]["theme"]
    assert t_out["mode"] == "accenture-corporate-blue"
    assert t_out["highlight_color"] == "#00D4FF"
    assert t_out["glass_opacity"] == 82

    det_css = client.get(f"/api/projects/{project_id}", headers=headers_a)
    css_art = next(a for a in det_css.json()["artifacts"] if a["artifact_name"] == "frontend/src/app/globals.css")
    assert "--app-primary: #A100FF;" in css_art["artifact_content"]
    assert "--app-highlight: #00D4FF;" in css_art["artifact_content"]
