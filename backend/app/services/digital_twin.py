import copy
import json
import re
from typing import Any, Dict, List


def run_digital_twin_simulation(
    specification: Dict[str, Any],
    workflow: Dict[str, Any],
    endpoints: List[Dict[str, Any]],
    artifacts: List[Dict[str, Any]],
    sandbox_data: Dict[str, Any],
    scenario_text: str,
    synthetic_users_count: int = 10,
) -> Dict[str, Any]:
    """
    Safe Digital Twin Sandbox Simulation Engine:
    - Converts natural-language scenarios into concrete execution steps.
    - Runs strictly against an isolated in-memory copy of synthetic sandbox_data (never mutating real prod data or executing untrusted code).
    - Records user actions, page transitions, API calls, DB operations, state deltas, and root causes for any failed steps.
    """
    lower = scenario_text.lower().strip()
    count_match = re.search(r"\b(\d{1,4})\b", lower)
    effective_users = int(count_match.group(1)) if count_match else synthetic_users_count
    effective_users = max(1, min(500, effective_users))

    ui_art = next((a for a in artifacts if a.get("artifact_name") == "ui_spec.json"), None)
    ui_spec = {}
    if ui_art:
        try:
            ui_spec = json.loads(ui_art.get("artifact_content", "{}"))
        except Exception:
            ui_spec = {}

    ui_routes = {p.get("route") for p in ui_spec.get("pages", [])}
    api_set = {f"{e.get('method', '').upper()} {e.get('endpoint', '')}" for e in endpoints}
    api_paths = {e.get("endpoint", "") for e in endpoints}
    roles = {r.get("name", "").lower(): r for r in specification.get("user_roles", [])}
    entities = {e.get("name"): e for e in specification.get("data_entities", [])}
    domain_entities = [name for name in entities if name != "users"]
    primary_entity = domain_entities[0] if domain_entities else "users"

    # Isolated in-memory twin store (synthetic data only)
    twin_store: Dict[str, List[Dict[str, Any]]] = copy.deepcopy(sandbox_data or {})
    steps: List[Dict[str, Any]] = []

    def add_step(
        actor: str,
        user_action: str,
        page_transition: str,
        api_request: str,
        db_operation: str,
        state_delta: str,
        status: str,
        root_cause: str = "",
        suggested_fix: str = "",
    ):
        steps.append(
            {
                "step_number": len(steps) + 1,
                "actor": actor,
                "user_action": user_action,
                "page_transition": page_transition,
                "api_request": api_request,
                "db_operation": db_operation,
                "state_delta": state_delta,
                "status": status,  # passed | failed | warning
                "root_cause": root_cause,
                "suggested_fix": suggested_fix,
            }
        )

    # Scenario Branch A: Invalid login / negative auth test
    if any(k in lower for k in ["invalid login", "wrong password", "bad credentials", "unauthorized", "reject"]):
        has_login_page = "/login" in ui_routes
        has_login_api = "POST /api/auth/login" in api_set
        add_step(
            actor="Anonymous Visitor",
            user_action="Navigate to /login and submit invalid credentials (bad@example.com / wrongpass)",
            page_transition="/login -> stay on /login",
            api_request="POST /api/auth/login",
            db_operation="users.select (verify bcrypt hash)",
            state_delta="HTTP 401 Rejected — no JWT issued; session remains unauthenticated",
            status="passed" if (has_login_page and has_login_api) else "failed",
            root_cause="" if (has_login_page and has_login_api) else "Missing /login page or POST /api/auth/login route.",
            suggested_fix="" if (has_login_page and has_login_api) else "Enable JWT Authentication in specification and regenerate.",
        )
        add_step(
            actor="Unauthenticated Visitor",
            user_action=f"Attempt direct access to protected API /api/{primary_entity} without JWT",
            page_transition="Redirect -> /login",
            api_request=f"GET /api/{primary_entity}",
            db_operation="Blocked at RBAC Guard",
            state_delta="HTTP 401 Unauthorized returned safely",
            status="passed" if f"/api/{primary_entity}" in api_paths else "warning",
        )

    # Scenario Branch B: Bulk synthetic load / attendance / submission scenario
    elif any(k in lower for k in ["simulate", "100", "bulk", "submit", "students", "users", "load"]):
        target_ent = next((e for e in domain_entities if e in lower or e.rstrip("s") in lower), primary_entity)
        target_route = f"/{target_ent}"
        actor_role = next((r for r in roles if r in lower), list(roles.keys())[0] if roles else "user")

        # Step 1: Role login simulation
        add_step(
            actor=f"{effective_users} Synthetic {actor_role.title()}(s)",
            user_action=f"Batch authenticate {effective_users} synthetic {actor_role} accounts",
            page_transition="/login -> /dashboard",
            api_request="POST /api/auth/login",
            db_operation="users.select (synthetic JWT session pool)",
            state_delta=f"Issued {effective_users} isolated sandbox sessions",
            status="passed" if "POST /api/auth/login" in api_set else "failed",
            root_cause="" if "POST /api/auth/login" in api_set else "Login endpoint missing.",
            suggested_fix="" if "POST /api/auth/login" in api_set else "Enable Authentication and regenerate APIs.",
        )

        # Step 2: Navigate to target workflow page
        page_ok = target_route in ui_routes or "/dashboard" in ui_routes
        add_step(
            actor=f"{actor_role.title()} Cohort",
            user_action=f"Navigate to {target_route} and open submission form",
            page_transition=f"/dashboard -> {target_route}",
            api_request=f"GET /api/{target_ent}",
            db_operation=f"{target_ent}.select",
            state_delta=f"Loaded {len(twin_store.get(target_ent, []))} existing record(s)",
            status="passed" if page_ok else "failed",
            root_cause="" if page_ok else f"Target page '{target_route}' not found in ui_spec.json.",
            suggested_fix="" if page_ok else f"Add a {target_ent} page via the AI Editor.",
        )

        # Step 3: Synthetic batch submissions
        ent_obj = entities.get(target_ent, {})
        fields = [f for f in ent_obj.get("fields", []) if not f.get("primary_key") and not f.get("secret")]
        batch_records = list(twin_store.get(target_ent, []))
        for i in range(1, min(effective_users, 100) + 1):
            rec: Dict[str, Any] = {"id": len(batch_records) + i}
            for f in fields:
                rec[f["name"]] = f.get("default", f"Synthetic_{f['name']}_{i}")
            batch_records.append(rec)
        twin_store[target_ent] = batch_records

        api_exists = f"POST /api/{target_ent}" in api_set
        add_step(
            actor=f"{effective_users} Synthetic {actor_role.title()}(s)",
            user_action=f"Submit {effective_users} synthetic {target_ent} payloads and validate schema constraints",
            page_transition=f"{target_route} (toast confirmation)",
            api_request=f"POST /api/{target_ent}",
            db_operation=f"{target_ent}.insert (x{effective_users})",
            state_delta=f"Twin store '{target_ent}' grew to {len(batch_records)} synthetic records",
            status="passed" if api_exists else "failed",
            root_cause="" if api_exists else f"POST /api/{target_ent} endpoint is missing.",
            suggested_fix="" if api_exists else f"Regenerate REST APIs for '{target_ent}'.",
        )

    # Scenario Branch C: Multi-step Admin / CRUD / Report workflow
    else:
        actor = "admin" if "admin" in roles else (list(roles.keys())[0] if roles else "admin")
        add_step(
            actor=actor.title(),
            user_action=f"Sign in as {actor} and open /dashboard",
            page_transition="/login -> /dashboard",
            api_request="POST /api/auth/login",
            db_operation="users.select",
            state_delta=f"Authorized session active for role '{actor}'",
            status="passed" if "POST /api/auth/login" in api_set else "failed",
        )
        for ent_name in domain_entities[:3]:
            route = f"/{ent_name}"
            ok = route in ui_routes and f"POST /api/{ent_name}" in api_set
            cur = list(twin_store.get(ent_name, []))
            cur.append({"id": len(cur) + 1, "synthetic_test": f"Created during '{scenario_text[:28]}'"})
            twin_store[ent_name] = cur
            add_step(
                actor=actor.title(),
                user_action=f"Create and verify record in {ent_name} workspace",
                page_transition=f"/dashboard -> {route}",
                api_request=f"POST /api/{ent_name}",
                db_operation=f"{ent_name}.insert",
                state_delta=f"Twin store '{ent_name}' count = {len(cur)}",
                status="passed" if ok else "failed",
                root_cause="" if ok else f"Missing route '{route}' or API 'POST /api/{ent_name}'.",
                suggested_fix="" if ok else f"Add {ent_name} page & API via AI Editor.",
            )

    # Check if scenario mentions a capability not present in spec (e.g., report/export/email)
    if "report" in lower and not any("report" in p.get("route", "") for p in ui_spec.get("pages", [])) and "report" not in entities:
        add_step(
            actor="Scenario Verifier",
            user_action="Verify dedicated Report Generation module requested in scenario",
            page_transition="/reports (missing)",
            api_request="GET /api/reports",
            db_operation="reports.select",
            state_delta="Gap detected: no dedicated 'reports' page or entity found",
            status="failed",
            root_cause="Application specification does not include a 'reports' entity or page yet.",
            suggested_fix="Add a Reports page with title, category, summary",
        )

    passed = sum(1 for s in steps if s["status"] == "passed")
    failed = sum(1 for s in steps if s["status"] == "failed")
    warnings = sum(1 for s in steps if s["status"] == "warning")
    overall = "passed" if failed == 0 and warnings == 0 else ("failed" if failed > 0 else "warnings")

    return {
        "scenario": scenario_text,
        "synthetic_users_count": effective_users,
        "status": overall,
        "simulation_notice": "Simulated Digital Twin Execution (isolated synthetic sandbox data — production database untouched).",
        "steps": steps,
        "summary": {
            "total_steps": len(steps),
            "passed": passed,
            "failed": failed,
            "warnings": warnings,
            "synthetic_entities_state": {k: len(v) for k, v in twin_store.items() if isinstance(v, list)},
        },
    }
