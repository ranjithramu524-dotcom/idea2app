import json
from typing import Any, Dict, List


def verify_requirements(
    specification: Dict[str, Any],
    workflow: Dict[str, Any],
    workflow_validation: Dict[str, Any],
    schema_data: Dict[str, Any],
    endpoints: List[Dict[str, Any]],
    artifacts: List[Dict[str, Any]],
    latest_test: Dict[str, Any] = None,
) -> Dict[str, Any]:
    """
    Strictly compare generated application artifacts against original user requirements.
    Never marks a requirement 'implemented' unless its page, API, DB entity, workflow,
    and verification checks actually exist and pass.
    """
    req_items = specification.get("requirement_mapping", [])
    ui_art = next((a for a in artifacts if a.get("artifact_name") == "ui_spec.json"), None)
    ui_routes = set()
    if ui_art:
        try:
            ui_json = json.loads(ui_art.get("artifact_content", "{}"))
            ui_routes = {p.get("route") for p in ui_json.get("pages", [])}
        except Exception:
            ui_routes = set()

    entity_names = {e.get("name") for e in (schema_data or {}).get("entities", [])}
    api_paths = {e.get("endpoint") for e in endpoints}
    wf_valid = bool(workflow) and (workflow_validation or {}).get("status") in ("valid", "warnings")
    tests_executed = latest_test is not None
    tests_passing = tests_executed and (latest_test or {}).get("failed_count", 1) == 0

    verified: List[Dict[str, Any]] = []
    for item in req_items:
        target_page = item.get("page", "")
        target_entity = item.get("entity", "")
        target_api = item.get("api", "")

        has_page = target_page in ui_routes
        has_entity = target_entity in entity_names
        has_api = target_api in api_paths or any(target_entity and f"/api/{target_entity}" in p for p in api_paths)

        checks = {
            "ui_page": has_page,
            "database_entity": has_entity,
            "api_endpoint": has_api,
            "workflow_valid": wf_valid,
            "tests_verified": tests_passing,
        }
        true_count = sum(1 for v in checks.values() if v)

        if has_page and has_entity and has_api and wf_valid and tests_passing:
            status = "implemented"
        elif true_count >= 2:
            status = "partially_implemented"
        else:
            status = "missing"

        missing_parts = [k.replace("_", " ") for k, v in checks.items() if not v]
        verified.append(
            {
                "id": item.get("id", "REQ"),
                "requirement": item.get("requirement", ""),
                "page": target_page,
                "entity": target_entity,
                "api": target_api,
                "status": status,
                "checks": checks,
                "missing_parts": missing_parts,
            }
        )

    return {
        "total": len(verified),
        "implemented_count": sum(1 for r in verified if r["status"] == "implemented"),
        "partial_count": sum(1 for r in verified if r["status"] == "partially_implemented"),
        "missing_count": sum(1 for r in verified if r["status"] == "missing"),
        "tests_executed": tests_executed,
        "items": verified,
    }


def compute_health_and_intelligence(
    specification: Dict[str, Any],
    workflow: Dict[str, Any],
    workflow_validation: Dict[str, Any],
    schema_data: Dict[str, Any],
    endpoints: List[Dict[str, Any]],
    artifacts: List[Dict[str, Any]],
    latest_test: Dict[str, Any] = None,
) -> Dict[str, Any]:
    """
    Compute:
    - AI Application Health Score (0-100)
    - Smart Missing-Feature Detection
    - AI Dependency Intelligence Matrix
    - AI Project Explanation
    """
    score = 0
    breakdown: List[Dict[str, Any]] = []

    if specification:
        score += 20
        breakdown.append({"area": "Requirements Specification", "points": 20, "max": 20, "status": "good"})
    else:
        breakdown.append({"area": "Requirements Specification", "points": 0, "max": 20, "status": "missing"})

    wf_status = (workflow_validation or {}).get("status", "pending")
    if workflow and wf_status == "valid":
        score += 20
        breakdown.append({"area": "Executable Workflow", "points": 20, "max": 20, "status": "good"})
    elif workflow:
        score += 12
        breakdown.append({"area": "Executable Workflow", "points": 12, "max": 20, "status": "warning"})
    else:
        breakdown.append({"area": "Executable Workflow", "points": 0, "max": 20, "status": "missing"})

    entities = (schema_data or {}).get("entities", [])
    if len(entities) >= 2:
        score += 20
        breakdown.append({"area": "Database Schema & Relations", "points": 20, "max": 20, "status": "good"})
    elif entities:
        score += 10
        breakdown.append({"area": "Database Schema & Relations", "points": 10, "max": 20, "status": "warning"})
    else:
        breakdown.append({"area": "Database Schema & Relations", "points": 0, "max": 20, "status": "missing"})

    if len(endpoints) >= 4:
        score += 20
        breakdown.append({"area": "REST API & Security", "points": 20, "max": 20, "status": "good"})
    elif endpoints:
        score += 10
        breakdown.append({"area": "REST API & Security", "points": 10, "max": 20, "status": "warning"})
    else:
        breakdown.append({"area": "REST API & Security", "points": 0, "max": 20, "status": "missing"})

    has_fe = any(a.get("artifact_type") == "frontend_code" for a in artifacts)
    has_be = any(a.get("artifact_type") == "backend_code" for a in artifacts)
    if has_fe and has_be:
        score += 20
        breakdown.append({"area": "Full-Stack Code Artifacts", "points": 20, "max": 20, "status": "good"})
    elif has_fe or has_be:
        score += 10
        breakdown.append({"area": "Full-Stack Code Artifacts", "points": 10, "max": 20, "status": "warning"})
    else:
        breakdown.append({"area": "Full-Stack Code Artifacts", "points": 0, "max": 20, "status": "missing"})

    # Deduct slightly if latest test run had failures
    if latest_test and latest_test.get("failed_count", 0) > 0:
        score = max(0, score - min(15, latest_test["failed_count"] * 5))

    # Smart Missing-Feature Detection
    features_text = " ".join(specification.get("core_features", [])).lower()
    suggestions: List[Dict[str, str]] = []
    if "notification" not in features_text and "email" not in features_text:
        suggestions.append(
            {
                "title": "Automated Email Notifications",
                "reason": "Users benefit from instant confirmation emails when key records or accounts are created.",
                "prompt": "Add email notifications when new records or accounts are created",
            }
        )
    if "search" not in features_text:
        suggestions.append(
            {
                "title": "Multi-Field Search & Filtering",
                "reason": "Improves usability when records grow beyond a single page.",
                "prompt": "Add search and filtering to all management tables",
            }
        )
    if not any(e["name"] == "audit_logs" for e in entities) and "audit" not in features_text:
        suggestions.append(
            {
                "title": "Role-Based Announcements / Activity Feed",
                "reason": "Keeps users informed of updates inside the dashboard.",
                "prompt": "Add an announcements page so admins can post updates for all users",
            }
        )
    if "dark mode" not in str(specification.get("design_preferences", {})).lower():
        suggestions.append(
            {
                "title": "Glassmorphism Dark Theme Polish",
                "reason": "Elevates visual hierarchy for dashboards and login screens.",
                "prompt": "Change the login page and dashboard to a modern glassmorphism dark mode design",
            }
        )

    # AI Dependency Intelligence Matrix
    dependency_matrix: List[Dict[str, Any]] = []
    for page in specification.get("pages", []):
        ent_name = page.get("entity")
        related_apis = [
            f"{ep['method']} {ep['endpoint']}"
            for ep in endpoints
            if (ent_name and f"/api/{ent_name}" in ep.get("endpoint", ""))
            or (page.get("type") == "auth" and "/auth/" in ep.get("endpoint", ""))
            or (page.get("type") == "file_upload" and "/files/" in ep.get("endpoint", ""))
        ]
        related_nodes = [
            n["node_id"]
            for n in (workflow or {}).get("nodes", [])
            if (ent_name and ent_name in n["node_id"])
            or (page.get("type") == "auth" and "auth" in n["node_id"])
            or (page.get("type") == "dashboard" and "dashboard" in n["node_id"])
        ]
        dependency_matrix.append(
            {
                "page": page["name"],
                "route": page["route"],
                "entity": ent_name or ("users" if page.get("type") == "auth" else "aggregate"),
                "apis": related_apis,
                "workflow_nodes": related_nodes,
            }
        )

    # Plain-English Project Explanation
    app_name = specification.get("app_name", "This application")
    roles_str = ", ".join(r.get("label", r.get("name", "")) for r in specification.get("user_roles", [])) or "Users"
    tables_str = ", ".join(e.get("label", e.get("name", "")) for e in entities)
    explanation = (
        f"{app_name} is structured as a modular full-stack web application serving {roles_str}. "
        f"Its data layer defines {len(entities)} relational tables ({tables_str}) backed by {specification.get('database_preference', 'PostgreSQL')}. "
        f"Every user action flows through a {len((workflow or {}).get('nodes', []))}-node validated workflow connecting Next.js UI pages "
        f"to {len(endpoints)} JWT-protected FastAPI REST endpoints."
    )

    req_verification = verify_requirements(
        specification=specification,
        workflow=workflow,
        workflow_validation=workflow_validation,
        schema_data=schema_data,
        endpoints=endpoints,
        artifacts=artifacts,
        latest_test=latest_test,
    )

    return {
        "health_score": score,
        "breakdown": breakdown,
        "missing_feature_suggestions": suggestions[:4],
        "dependency_matrix": dependency_matrix,
        "requirement_mapping": specification.get("requirement_mapping", []),
        "requirement_verification": req_verification,
        "project_explanation": explanation,
    }
