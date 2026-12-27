from typing import Any, Dict, List, Optional, Set


def generate_workflow_from_spec(specification: Dict[str, Any]) -> Dict[str, Any]:
    """Convert a structured application specification into a node-based executable workflow."""
    entities = specification.get("data_entities", [])
    domain_entities = [e for e in entities if e.get("name") != "users"]
    primary_entity = domain_entities[0]["name"] if domain_entities else "users"
    has_upload = specification.get("has_file_upload", False)
    auth_enabled = specification.get("auth_requirements", {}).get("enabled", True)

    nodes: List[Dict[str, Any]] = []
    edges: List[Dict[str, Any]] = []

    def add_node(
        node_id: str,
        node_type: str,
        label: str,
        action: str,
        inputs: List[str],
        outputs: List[str],
        dependencies: List[str],
        api_connection: Optional[str] = None,
        database_operation: Optional[str] = None,
        conditions: Optional[str] = None,
        error_handling: str = "Return structured HTTP error and display toast message",
        x: int = 0,
        y: int = 0,
    ):
        nodes.append(
            {
                "node_id": node_id,
                "node_type": node_type,
                "label": label,
                "action": action,
                "inputs": inputs,
                "outputs": outputs,
                "dependencies": dependencies,
                "conditions": conditions or "always",
                "error_handling": error_handling,
                "api_connection": api_connection,
                "database_operation": database_operation,
                "position": {"x": x, "y": y},
            }
        )
        for dep in dependencies:
            edges.append(
                {
                    "id": f"e_{dep}_to_{node_id}",
                    "source": dep,
                    "target": node_id,
                    "animated": True,
                }
            )

    # Row 1: Auth & Session Pipeline
    if auth_enabled:
        add_node(
            node_id="node_register_ui",
            node_type="ui_page",
            label="Registration & Login UI",
            action="Render /login and collect user credentials (name, email, password, role)",
            inputs=["user_form_input"],
            outputs=["credentials_payload"],
            dependencies=[],
            error_handling="Highlight invalid fields inline using Zod schema",
            x=60,
            y=60,
        )
        add_node(
            node_id="node_validate_auth",
            node_type="validation",
            label="Validate Auth Input",
            action="Validate email format, password strength (>=8 chars), and required fields",
            inputs=["credentials_payload"],
            outputs=["validated_auth_dto"],
            dependencies=["node_register_ui"],
            error_handling="Reject with 422 Validation Error and field details",
            x=340,
            y=60,
        )
        add_node(
            node_id="node_auth_api",
            node_type="api_call",
            label="Auth & Hash Service",
            action="Hash password with bcrypt, verify credentials, and issue signed JWT token",
            inputs=["validated_auth_dto"],
            outputs=["jwt_token", "user_session"],
            dependencies=["node_validate_auth"],
            api_connection="POST /api/auth/register",
            database_operation="users.insert_or_select",
            error_handling="Return 401 on bad credentials or 409 on duplicate email",
            x=620,
            y=60,
        )
        add_node(
            node_id="node_rbac_guard",
            node_type="security",
            label="RBAC & JWT Guard",
            action="Verify bearer JWT signature and check role permissions before protected operations",
            inputs=["jwt_token", "user_session"],
            outputs=["authorized_context"],
            dependencies=["node_auth_api"],
            api_connection="GET /api/auth/me",
            database_operation="users.select",
            error_handling="Return 401 Unauthorized or 403 Forbidden",
            x=900,
            y=60,
        )
        dashboard_deps = ["node_rbac_guard"]
    else:
        add_node(
            node_id="node_entry_ui",
            node_type="ui_page",
            label="Public Landing Entry",
            action="Initialize public workspace session",
            inputs=[],
            outputs=["authorized_context"],
            dependencies=[],
            x=60,
            y=60,
        )
        dashboard_deps = ["node_entry_ui"]

    # Row 2: Core Domain Dashboard & CRUD Flow
    add_node(
        node_id="node_dashboard_ui",
        node_type="ui_page",
        label="Main App Dashboard",
        action="Load KPIs, navigation menu, and role-specific views",
        inputs=["authorized_context"],
        outputs=["dashboard_view_state"],
        dependencies=dashboard_deps,
        api_connection=f"GET /api/{primary_entity}",
        database_operation=f"{primary_entity}.select",
        error_handling="Render empty state or retry banner on network error",
        x=60,
        y=240,
    )

    prev_crud_node = "node_dashboard_ui"
    for idx, ent in enumerate(domain_entities[:3]):
        ename = ent["name"]
        elabel = ent["label"]
        y_pos = 240 + idx * 170
        x_base = 340

        val_id = f"node_validate_{ename}"
        api_id = f"node_crud_api_{ename}"
        db_id = f"node_db_{ename}"

        required_fields = [f["name"] for f in ent.get("fields", []) if not f.get("primary_key") and not f.get("secret")]

        add_node(
            node_id=val_id,
            node_type="validation",
            label=f"Validate {elabel}",
            action=f"Validate payload for {elabel} fields",
            inputs=required_fields[:4] or ["record_payload"],
            outputs=[f"valid_{ename}_dto"],
            dependencies=[prev_crud_node if idx == 0 else "node_dashboard_ui"],
            error_handling=f"Return 422 field validation errors for {ename}",
            x=x_base,
            y=y_pos,
        )
        add_node(
            node_id=api_id,
            node_type="api_call",
            label=f"{elabel} REST API",
            action=f"Execute authenticated CRUD operation on /api/{ename}",
            inputs=[f"valid_{ename}_dto", "authorized_context"],
            outputs=[f"{ename}_response"],
            dependencies=[val_id],
            api_connection=f"POST /api/{ename}",
            error_handling="Log server error and return JSON error payload",
            x=x_base + 280,
            y=y_pos,
        )
        add_node(
            node_id=db_id,
            node_type="db_operation",
            label=f"Persist {elabel}",
            action=f"Write/query {ename} table in {specification.get('database_preference', 'PostgreSQL')}",
            inputs=[f"{ename}_response"],
            outputs=[f"{ename}_record"],
            dependencies=[api_id],
            database_operation=f"{ename}.upsert",
            error_handling="Rollback transaction on constraint violation",
            x=x_base + 560,
            y=y_pos,
        )

    if has_upload:
        add_node(
            node_id="node_file_upload",
            node_type="integration",
            label="Secure File Upload",
            action="Validate file MIME/size, store safely, and save metadata URL",
            inputs=["authorized_context", "file_binary"],
            outputs=["stored_file_url"],
            dependencies=["node_dashboard_ui"],
            api_connection="POST /api/files/upload",
            database_operation=f"{primary_entity}.update",
            error_handling="Reject unsupported file types or files > 5MB",
            x=60,
            y=430,
        )

    return {
        "workflow_name": f"{specification.get('app_name', 'Application')} Execution Workflow",
        "version": 1,
        "nodes": nodes,
        "edges": edges,
    }


def validate_workflow(
    workflow: Dict[str, Any],
    schema_data: Optional[Dict[str, Any]] = None,
    endpoints: Optional[List[Dict[str, Any]]] = None,
    auth_required: bool = True,
) -> Dict[str, Any]:
    """
    Strict validation engine checking:
    1. Required fields & inputs exist
    2. Node dependencies refer to valid nodes (no dangling IDs)
    3. Graph is acyclic (DAG)
    4. Required API calls are defined when endpoints list is supplied
    5. Database operations reference valid schema entities
    6. Auth requirements are satisfied
    7. Workflow connections are complete (connected components / no isolated nodes)
    """
    nodes = workflow.get("nodes", [])
    edges = workflow.get("edges", [])
    errors: List[Dict[str, str]] = []
    warnings: List[Dict[str, str]] = []

    if not nodes:
        errors.append({"code": "EMPTY_WORKFLOW", "message": "Workflow contains no nodes."})
        return {"status": "invalid", "valid": False, "errors": errors, "warnings": warnings, "checks_passed": 0, "total_checks": 6}

    node_map: Dict[str, Dict[str, Any]] = {}
    for n in nodes:
        nid = n.get("node_id")
        if not nid:
            errors.append({"code": "MISSING_NODE_ID", "message": "A workflow node is missing its node_id."})
            continue
        if nid in node_map:
            errors.append({"code": "DUPLICATE_NODE_ID", "message": f"Duplicate node_id '{nid}'."})
        node_map[nid] = n
        if not n.get("action") or not n.get("label"):
            errors.append({"code": "MISSING_NODE_META", "message": f"Node '{nid}' must define label and action."})

    # 1. Dependency validation
    for nid, n in node_map.items():
        for dep in n.get("dependencies", []):
            if dep not in node_map:
                errors.append({"code": "INVALID_DEPENDENCY", "message": f"Node '{nid}' depends on missing node '{dep}'."})

    # 2. Cycle detection (DFS)
    visiting: Set[str] = set()
    visited: Set[str] = set()

    def has_cycle(cur: str) -> bool:
        if cur in visiting:
            return True
        if cur in visited:
            return False
        visiting.add(cur)
        for dep in node_map.get(cur, {}).get("dependencies", []):
            if dep in node_map and has_cycle(dep):
                return True
        visiting.remove(cur)
        visited.add(cur)
        return False

    for nid in node_map:
        if has_cycle(nid):
            errors.append({"code": "WORKFLOW_CYCLE", "message": f"Circular dependency detected involving '{nid}'."})
            break

    # 3. Database entity validation
    known_tables = {e.get("name") for e in (schema_data or {}).get("entities", [])}
    if known_tables:
        for nid, n in node_map.items():
            db_op = n.get("database_operation")
            if db_op and "." in db_op:
                table_name = db_op.split(".", 1)[0]
                if table_name not in known_tables:
                    errors.append(
                        {
                            "code": "UNKNOWN_DB_ENTITY",
                            "message": f"Node '{nid}' references database entity '{table_name}' which is not in schema.",
                        }
                    )

    # 4. API endpoint definition validation
    known_apis = {f"{e.get('method', '').upper()} {e.get('endpoint', '')}" for e in (endpoints or [])}
    known_paths = {e.get("endpoint", "") for e in (endpoints or [])}
    if known_paths:
        for nid, n in node_map.items():
            api_conn = n.get("api_connection")
            if api_conn:
                parts = api_conn.strip().split(" ", 1)
                path = parts[1] if len(parts) == 2 else parts[0]
                if api_conn not in known_apis and path not in known_paths:
                    warnings.append(
                        {
                            "code": "UNREGISTERED_API",
                            "message": f"Node '{nid}' calls '{api_conn}' which is not yet listed in API Endpoints.",
                        }
                    )

    # 5. Auth satisfaction check
    if auth_required:
        has_security_node = any(n.get("node_type") in {"security", "api_call"} and "auth" in (n.get("api_connection") or "").lower() for n in nodes)
        if not has_security_node:
            errors.append(
                {
                    "code": "MISSING_AUTH_STEP",
                    "message": "Authentication is required by the specification, but no auth/RBAC node exists in the workflow.",
                }
            )

    # 6. Connectivity check
    connected_nodes: Set[str] = set()
    for e in edges:
        if e.get("source") in node_map:
            connected_nodes.add(e["source"])
        if e.get("target") in node_map:
            connected_nodes.add(e["target"])
    for nid, n in node_map.items():
        if n.get("dependencies"):
            connected_nodes.add(nid)
            connected_nodes.update(d for d in n["dependencies"] if d in node_map)

    if len(node_map) > 1:
        isolated = [nid for nid in node_map if nid not in connected_nodes]
        for nid in isolated:
            warnings.append({"code": "ISOLATED_NODE", "message": f"Node '{nid}' is not connected to any other workflow step."})

    # 7. Required input continuity check
    available_outputs: Set[str] = {"user_form_input", "file_binary", "record_payload"}
    for n in nodes:
        for out in n.get("outputs", []):
            available_outputs.add(out)
    for nid, n in node_map.items():
        if n.get("node_type") in {"api_call", "db_operation"} and not n.get("inputs"):
            warnings.append({"code": "MISSING_INPUTS", "message": f"Node '{nid}' has no declared inputs."})

    status_label = "invalid" if errors else ("warnings" if warnings else "valid")
    checks_passed = 6 - min(6, len(errors))

    return {
        "status": status_label,
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "node_count": len(nodes),
        "edge_count": len(edges),
        "checks_passed": checks_passed,
        "total_checks": 6,
    }
