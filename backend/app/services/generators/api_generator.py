from typing import Any, Dict, List


def generate_api_specifications(specification: Dict[str, Any]) -> Dict[str, Any]:
    """Generate structured REST API endpoint specs, OpenAPI 3.1 doc, and dependency map."""
    entities = specification.get("data_entities", [])
    domain_entities = [e for e in entities if e.get("name") != "users"]
    has_upload = specification.get("has_file_upload", False)
    app_name = specification.get("app_name", "Generated App")

    endpoints: List[Dict[str, Any]] = [
        {
            "endpoint": "/api/auth/register",
            "method": "POST",
            "specification_json": {
                "summary": "Register a new user account",
                "tag": "Authentication",
                "auth_required": False,
                "roles": ["public"],
                "request_body": {"name": "string", "email": "string (email)", "password": "string (min 8)", "role": "string"},
                "query_params": [],
                "response_format": {"access_token": "string", "token_type": "bearer", "user": {"id": "int", "email": "string", "role": "string"}},
                "validation_rules": ["email must be valid and unique", "password >= 8 characters"],
                "error_responses": {"409": "Email already registered", "422": "Validation error"},
                "entity": "users",
            },
        },
        {
            "endpoint": "/api/auth/login",
            "method": "POST",
            "specification_json": {
                "summary": "Authenticate user and return JWT",
                "tag": "Authentication",
                "auth_required": False,
                "roles": ["public"],
                "request_body": {"email": "string", "password": "string"},
                "query_params": [],
                "response_format": {"access_token": "string", "token_type": "bearer", "user": {"id": "int", "email": "string", "role": "string"}},
                "validation_rules": ["email and password required"],
                "error_responses": {"401": "Invalid credentials"},
                "entity": "users",
            },
        },
        {
            "endpoint": "/api/auth/me",
            "method": "GET",
            "specification_json": {
                "summary": "Get currently authenticated user",
                "tag": "Authentication",
                "auth_required": True,
                "roles": [r["name"] for r in specification.get("user_roles", [])] or ["user"],
                "request_body": None,
                "query_params": [],
                "response_format": {"id": "int", "name": "string", "email": "string", "role": "string"},
                "validation_rules": ["Valid Bearer JWT required"],
                "error_responses": {"401": "Unauthorized"},
                "entity": "users",
            },
        },
    ]

    all_roles = [r["name"] for r in specification.get("user_roles", [])] or ["user", "admin"]

    for ent in domain_entities:
        name = ent["name"]
        label = ent.get("label", name.title())
        sample_body = {
            f["name"]: f.get("default", f["type"])
            for f in ent.get("fields", [])
            if not f.get("primary_key") and not f.get("secret") and f["name"] != "created_at"
        }
        required_rules = [
            f"{f['name']} ({f['type']}) is required"
            for f in ent.get("fields", [])
            if f.get("required") and not f.get("primary_key")
        ]

        endpoints.extend(
            [
                {
                    "endpoint": f"/api/{name}",
                    "method": "GET",
                    "specification_json": {
                        "summary": f"List and search {label}",
                        "tag": label,
                        "auth_required": True,
                        "roles": all_roles,
                        "request_body": None,
                        "query_params": [
                            {"name": "search", "type": "string", "required": False},
                            {"name": "limit", "type": "integer", "required": False},
                            {"name": "offset", "type": "integer", "required": False},
                        ],
                        "response_format": {"items": [sample_body], "total": "integer"},
                        "validation_rules": ["limit <= 100"],
                        "error_responses": {"401": "Unauthorized"},
                        "entity": name,
                    },
                },
                {
                    "endpoint": f"/api/{name}",
                    "method": "POST",
                    "specification_json": {
                        "summary": f"Create a new {label} record",
                        "tag": label,
                        "auth_required": True,
                        "roles": all_roles,
                        "request_body": sample_body,
                        "query_params": [],
                        "response_format": {"id": "integer", **sample_body},
                        "validation_rules": required_rules or ["Valid JSON body required"],
                        "error_responses": {"401": "Unauthorized", "422": "Validation error"},
                        "entity": name,
                    },
                },
                {
                    "endpoint": f"/api/{name}/{{id}}",
                    "method": "GET",
                    "specification_json": {
                        "summary": f"Retrieve {label} by ID",
                        "tag": label,
                        "auth_required": True,
                        "roles": all_roles,
                        "request_body": None,
                        "query_params": [],
                        "response_format": {"id": "integer", **sample_body},
                        "validation_rules": ["id must be positive integer"],
                        "error_responses": {"401": "Unauthorized", "404": f"{label} not found"},
                        "entity": name,
                    },
                },
                {
                    "endpoint": f"/api/{name}/{{id}}",
                    "method": "PUT",
                    "specification_json": {
                        "summary": f"Update {label} record",
                        "tag": label,
                        "auth_required": True,
                        "roles": all_roles,
                        "request_body": sample_body,
                        "query_params": [],
                        "response_format": {"id": "integer", **sample_body},
                        "validation_rules": required_rules,
                        "error_responses": {"401": "Unauthorized", "404": "Not found", "422": "Validation error"},
                        "entity": name,
                    },
                },
                {
                    "endpoint": f"/api/{name}/{{id}}",
                    "method": "DELETE",
                    "specification_json": {
                        "summary": f"Delete {label} record",
                        "tag": label,
                        "auth_required": True,
                        "roles": [r for r in all_roles if "admin" in r or "manager" in r or "faculty" in r] or all_roles,
                        "request_body": None,
                        "query_params": [],
                        "response_format": {"deleted": True, "id": "integer"},
                        "validation_rules": ["Requires authorized role"],
                        "error_responses": {"401": "Unauthorized", "403": "Forbidden", "404": "Not found"},
                        "entity": name,
                    },
                },
            ]
        )

    if has_upload:
        endpoints.append(
            {
                "endpoint": "/api/files/upload",
                "method": "POST",
                "specification_json": {
                    "summary": "Upload document or resume securely",
                    "tag": "Files",
                    "auth_required": True,
                    "roles": all_roles,
                    "request_body": {"file": "multipart/form-data (pdf/png/jpg, max 5MB)"},
                    "query_params": [],
                    "response_format": {"file_url": "string", "filename": "string", "size_bytes": "integer"},
                    "validation_rules": ["Allowed extensions: .pdf, .png, .jpg, .docx", "Max file size: 5MB"],
                    "error_responses": {"400": "Unsupported file type", "413": "File too large"},
                    "entity": domain_entities[0]["name"] if domain_entities else "users",
                },
            }
        )

    # Build OpenAPI 3.1 Document
    paths: Dict[str, Any] = {}
    for ep in endpoints:
        path = ep["endpoint"]
        method = ep["method"].lower()
        spec = ep["specification_json"]
        paths.setdefault(path, {})[method] = {
            "summary": spec["summary"],
            "tags": [spec["tag"]],
            "security": [{"BearerAuth": []}] if spec.get("auth_required") else [],
            "responses": {
                "200": {"description": "Success"},
                **{code: {"description": desc} for code, desc in spec.get("error_responses", {}).items()},
            },
        }
        if spec.get("request_body"):
            paths[path][method]["requestBody"] = {
                "required": True,
                "content": {"application/json": {"example": spec["request_body"]}},
            }

    openapi_doc = {
        "openapi": "3.1.0",
        "info": {
            "title": f"{app_name} API",
            "version": "1.0.0",
            "description": specification.get("purpose", "Generated by Idea2App"),
        },
        "paths": paths,
        "components": {
            "securitySchemes": {
                "BearerAuth": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}
            }
        },
    }

    # Dependency graph (Page -> API -> Entity)
    dependencies = []
    for ep in endpoints:
        spec = ep["specification_json"]
        dependencies.append(
            {
                "api": f"{ep['method']} {ep['endpoint']}",
                "entity": spec.get("entity"),
                "auth_required": spec.get("auth_required"),
                "roles": spec.get("roles", []),
            }
        )

    return {
        "endpoints": endpoints,
        "openapi": openapi_doc,
        "dependencies": dependencies,
    }
