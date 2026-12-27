import re
from typing import Any, Dict, List

from app.services.design_themes import THEME_PRESETS


def _slug(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")
    return cleaned or "custom_item"


def _clean_phrase(text: str) -> str:
    return text.strip().strip("\"'`.,;: ")


def _parse_field_list(raw_fields: str) -> List[Dict[str, Any]]:
    fields: List[Dict[str, Any]] = []
    parts = [p.strip() for p in re.split(r"[,;&]+|\band\b", raw_fields) if p.strip()]
    for p in parts[:8]:
        fname = _slug(p)
        if not fname or fname in {"id", "with", "fields", "columns"}:
            continue
        ftype = "string"
        default: Any = None
        if any(k in fname for k in ["price", "amount", "fee", "cost", "marks", "score", "rate", "salary", "total"]):
            ftype = "float"
            default = 0.0
        elif any(k in fname for k in ["count", "qty", "quantity", "age", "year", "semester", "rating", "credits"]):
            ftype = "integer"
            default = 1
        elif any(k in fname for k in ["date", "deadline", "dob"]):
            ftype = "date"
            default = "2026-12-27"
        elif any(k in fname for k in ["active", "available", "enabled", "verified", "paid", "completed", "issued"]):
            ftype = "boolean"
            default = True
        elif any(k in fname for k in ["description", "notes", "summary", "message", "bio", "address", "comment"]):
            ftype = "text"
            default = f"Sample {fname.replace('_', ' ')}"
        fields.append({"name": fname, "type": ftype, "required": True, **({"default": default} if default is not None else {})})
    return fields


def analyze_modification_request(
    instruction: str,
    specification: Dict[str, Any],
    design_preferences: Dict[str, Any],
) -> Dict[str, Any]:
    """Analyze a natural-language modification instruction and produce a structured change plan."""
    raw = instruction.strip()
    lower = raw.lower()
    affected_areas: List[str] = []
    actions: List[Dict[str, Any]] = []
    summary_parts: List[str] = []

    # 1. Website Title / App Name change
    name_match = re.search(
        r"(?:rename|change|set|update|make)\s+(?:the\s+)?(?:app|website|site|project|platform|portal)?\s*(?:name|title)\s+(?:to|as|=)\s+[\"']?([^\"'\n.;]+)",
        raw,
        flags=re.IGNORECASE,
    ) or re.search(r"^(?:call\s+it|name\s+it)\s+[\"']?([^\"'\n.;]+)", raw, flags=re.IGNORECASE)
    if name_match:
        new_name = _clean_phrase(name_match.group(1))
        if new_name:
            affected_areas.extend(["Website Branding", "Frontend Header", "Project Metadata"])
            summary_parts.append(f"Rename website title to '{new_name}'")
            actions.append({"type": "set_app_name", "app_name": new_name})

    # 2. Hero Heading / Tagline / Subtitle / Description / Welcome Text change
    hero_title_match = re.search(
        r"(?:change|set|update|make)\s+(?:the\s+)?(?:hero\s*(?:title|heading)|welcome\s*(?:title|heading|text)|main\s*heading|banner\s*title)\s+(?:to|as|=)\s+[\"']?([^\"'\n]+)",
        raw,
        flags=re.IGNORECASE,
    )
    if hero_title_match:
        ht = _clean_phrase(hero_title_match.group(1))
        if ht:
            affected_areas.extend(["Hero Banner", "Website Copy"])
            summary_parts.append(f"Update website hero heading to '{ht}'")
            actions.append({"type": "set_hero_title", "hero_title": ht})

    tagline_match = re.search(
        r"(?:change|set|update|make)\s+(?:the\s+)?(?:tagline|subtitle|sub-title|description|summary|bio|hero\s*text|banner\s*text|website\s*text)\s+(?:to|as|=)\s+[\"']?([^\"'\n]+)",
        raw,
        flags=re.IGNORECASE,
    )
    if tagline_match:
        tg = _clean_phrase(tagline_match.group(1))
        if tg:
            affected_areas.extend(["Website Copy", "Hero Banner"])
            summary_parts.append(f"Update website tagline/description to '{tg}'")
            actions.append({"type": "set_tagline", "tagline": tg})

    # 3. Add a custom banner / notice / card / section on the website
    banner_match = re.search(
        r"(?:add|show|create|display)\s+(?:(?:an|a)\s+)?(?:custom\s+)?(?:(?:notice|banner|alert|card|widget|section|callout)\s+)*(?:saying|with\s+text|titled|called|for|:)\s*[\"']?([^\"'\n]+)",
        raw,
        flags=re.IGNORECASE,
    ) or re.search(
        r"(?:add|show|create|display)\s+(?:(?:an|a)\s+)?(?:custom\s+)?(?:notice|banner|alert|card|widget|section|callout)\s+[\"']?([^\"'\n]+)",
        raw,
        flags=re.IGNORECASE,
    )
    if banner_match and not re.search(r"\bpage\b", lower):
        content = _clean_phrase(banner_match.group(1))
        if content:
            affected_areas.extend(["Website Dashboard", "UI Sections"])
            summary_parts.append(f"Add dashboard section/banner: '{content}'")
            actions.append(
                {
                    "type": "add_custom_section",
                    "section": {
                        "title": "Featured Highlight",
                        "content": content,
                        "badge": "AI Added",
                    },
                }
            )

    # 4. Theme / UI / Design tweaks
    design_keywords = [
        "dark mode", "dark theme", "light mode", "minimal light", "glassmorphism",
        "aurora", "bento", "topnav", "top nav", "horizontal nav", "sidebar",
        "color", "violet", "purple", "cyan", "emerald", "green", "coral",
        "sunset", "blue", "pink", "amber", "orange", "red", "rose", "indigo",
        "teal", "gold", "yellow", "theme", "font", "space grotesk", "mono",
        "serif", "pill", "sharp", "hero", "modern",
        "accenture", "apple", "cyberpunk", "crimson", "midnight", "linear",
        "material", "galaxy", "ocean", "luxury", "pastel", "fluent", "space", "swiss", "hustle", "neon violet",
    ]
    if any(k in lower for k in design_keywords):
        new_prefs = dict(design_preferences or {})
        design_changes: List[str] = []

        matched_preset = next(
            (
                t for t in THEME_PRESETS
                if t["name"].lower() in lower
                or t["id"].replace("-", " ") in lower
                or (t["id"] == "dark-aurora-saas" and ("dark aurora" in lower or "neon violet" in lower or "hustle" in lower))
                or (
                    t["id"] == "accenture-corporate-blue" and "accenture" in lower
                )
                or (t["id"] == "cyberpunk-neon" and "cyberpunk" in lower)
                or (t["id"] == "apple-minimalism" and "apple" in lower)
                or (t["id"] == "crimson-dark-premium" and "crimson" in lower)
                or (t["id"] == "luxury-black-gold" and "luxury" in lower and "gold" in lower)
                or (t["id"] == "ocean-breeze" and "ocean" in lower)
                or (t["id"] == "linear-developer-ui" and "linear" in lower)
                or (t["id"] == "material-design-3" and "material" in lower)
                or (t["id"] == "windows-fluent-design" and "fluent" in lower)
                or (t["id"] == "swiss-modern-typography" and "swiss" in lower)
                or (t["id"] == "deep-space-ai" and "deep space" in lower)
                or (t["id"] == "soft-pastel-minimalism" and "pastel" in lower)
                or (t["id"] == "purple-galaxy-gradient" and "galaxy" in lower)
                or (t["id"] == "futuristic-ai-workspace" and "futuristic ai" in lower)
            ),
            None,
        )

        if matched_preset:
            new_prefs.update(
                {
                    "theme": matched_preset["id"],
                    "accent_color": matched_preset["accent_color"],
                    "secondary_color": matched_preset["secondary_color"],
                    "highlight_color": matched_preset["highlight_color"],
                    "font": matched_preset["font"],
                    "layout": matched_preset["layout"],
                    "card_style": matched_preset["card_style"],
                    "button_style": matched_preset["button_style"],
                    "border_radius": matched_preset["border_radius"],
                    "density": matched_preset["density"],
                    "shadow_glow": matched_preset["shadow_glow"],
                    "glass_opacity": matched_preset["glass_opacity"],
                    "background_effect": matched_preset["background_effect"],
                }
            )
            design_changes.append(f"Apply '{matched_preset['name']}' UI/UX theme preset")
        elif "glassmorphism" in lower or "aurora" in lower:
            new_prefs["card_style"] = "glassmorphism"
            new_prefs["theme"] = "aurora-glass"
            design_changes.append("Apply Aurora frosted glassmorphism cards and ambient glowing borders")
        elif "light mode" in lower or "minimal light" in lower:
            new_prefs["theme"] = "minimal-light"
            design_changes.append("Switch application theme to Crisp Minimal Light mode")
        elif "sunset" in lower or "coral" in lower:
            new_prefs["theme"] = "sunset-coral"
            new_prefs["accent_color"] = "#f43f5e"
            new_prefs["secondary_color"] = "#f59e0b"
            design_changes.append("Apply Sunset Coral & Amber gradient palette")
        elif "emerald" in lower and "theme" in lower:
            new_prefs["theme"] = "emerald-fintech"
            new_prefs["accent_color"] = "#10b981"
            design_changes.append("Apply Emerald Fintech dark theme")
        elif "dark mode" in lower or "dark theme" in lower or re.search(r"\bdark\b", lower):
            new_prefs["theme"] = "obsidian-violet"
            design_changes.append("Enable matte dark mode palette across pages")

        if "bento" in lower:
            new_prefs["layout"] = "bento-grid"
            design_changes.append("Switch dashboard layout to Bento Grid modular cards")
        elif "top nav" in lower or "topnav" in lower or "horizontal" in lower:
            new_prefs["layout"] = "topnav-saas"
            design_changes.append("Switch navigation layout to Top Navigation SaaS header")
        elif "sidebar" in lower:
            new_prefs["layout"] = "sidebar-dashboard"
            design_changes.append("Switch navigation layout to Sidebar Dashboard")

        color_map = [
            (["cyan"], "#06b6d4", "electric cyan"),
            (["emerald", "green"], "#10b981", "emerald"),
            (["violet", "purple"], "#8b5cf6", "electric violet"),
            (["indigo"], "#6366f1", "indigo"),
            (["blue"], "#3b82f6", "electric blue"),
            (["teal"], "#14b8a6", "teal"),
            (["pink"], "#ec4899", "neon pink"),
            (["red", "rose"], "#f43f5e", "crimson rose"),
            (["amber", "orange", "gold", "yellow"], "#f59e0b", "amber gold"),
        ]
        for kws, hex_val, label in color_map:
            if any(re.search(rf"\b{kw}\b", lower) for kw in kws) and not ("sunset" in lower or "coral" in lower):
                new_prefs["accent_color"] = hex_val
                design_changes.append(f"Update primary accent color to {label} ({hex_val})")
                break

        if "space grotesk" in lower:
            new_prefs["font"] = "Space Grotesk"
            design_changes.append("Update typography to Space Grotesk")
        elif "mono" in lower or "jetbrains" in lower:
            new_prefs["font"] = "JetBrains Mono"
            design_changes.append("Update typography to JetBrains Mono")
        elif "serif" in lower or "georgia" in lower:
            new_prefs["font"] = "Georgia"
            design_changes.append("Update typography to Georgia editorial serif")

        if "pill" in lower:
            new_prefs["button_style"] = "soft-pill"
            design_changes.append("Use soft-pill button styling")
        elif "sharp" in lower:
            new_prefs["button_style"] = "sharp-tech"
            design_changes.append("Use sharp-tech button styling")

        if "hide hero" in lower or "remove hero" in lower:
            new_prefs["hero_enabled"] = False
            design_changes.append("Hide dashboard hero welcome banner")
        elif "hero" in lower and not hero_title_match:
            new_prefs["hero_enabled"] = True
            design_changes.append("Enable dashboard hero welcome banner")

        if "modern" in lower and not design_changes:
            new_prefs["card_style"] = "glassmorphism"
            new_prefs["button_style"] = "rounded-glow"
            new_prefs["theme"] = new_prefs.get("theme", "aurora-glass")
            design_changes.append("Apply modern glassmorphism cards and rounded glow UI polish")

        if design_changes:
            affected_areas.append("Design & Frontend Theme")
            summary_parts.extend(design_changes)
            actions.append({"type": "update_design", "preferences": new_prefs})

    # 5. Search / Filter functionality
    if any(k in lower for k in ["search", "filter", "sort"]):
        affected_areas.extend(["Frontend Tables", "API Query Params"])
        summary_parts.append("Enable live search and status filtering across table views and GET endpoints")
        actions.append({"type": "enable_search"})

    # 6. Email / Notification integration
    if any(k in lower for k in ["email", "notification", "notify", "alert", "sms"]):
        affected_areas.extend(["Integrations Hub", "Workflow Engine", "Backend Hooks"])
        summary_parts.append("Add email notification workflow node and server-side notification integration hook")
        actions.append({"type": "add_notifications"})

    # 7. Add field / column to existing entity
    field_match = re.search(
        r"(?:add|include)\s+(?:a\s+)?(?:field|column|input)?\s*[\"']?([a-zA-Z0-9_ ]+?)[\"']?\s+(?:field|column|input)?\s*(?:to|in|on)\s+(?:the\s+)?([a-zA-Z0-9_]+)",
        raw,
        flags=re.IGNORECASE,
    )
    if field_match:
        col_raw = _clean_phrase(field_match.group(1))
        target_raw = _slug(field_match.group(2))
        existing_entities = specification.get("data_entities", [])
        target_entity = next(
            (e for e in existing_entities if e["name"] == target_raw or e["name"].rstrip("s") == target_raw.rstrip("s")),
            None,
        )
        if target_entity and col_raw:
            parsed = _parse_field_list(col_raw)
            if parsed:
                affected_areas.extend(["Database Schema", "CRUD Forms & Tables", "Backend Models"])
                summary_parts.append(f"Add column '{parsed[0]['name']}' to '{target_entity['name']}' table and form")
                actions.append({"type": "add_field", "entity_name": target_entity["name"], "field": parsed[0]})

    # 8. Remove / Delete an existing page or entity
    remove_match = re.search(
        r"(?:remove|delete|hide)\s+(?:the\s+)?([a-zA-Z0-9_ ]+?)\s*(?:page|tab|section|table|module)\b",
        raw,
        flags=re.IGNORECASE,
    )
    if remove_match and "hero" not in lower:
        target_name = _clean_phrase(remove_match.group(1)).lower()
        affected_areas.extend(["Frontend Pages", "Navigation"])
        summary_parts.append(f"Remove '{target_name}' page from website navigation")
        actions.append({"type": "remove_page", "target": target_name})

    # 9. New Role / Dashboard detection
    role_match = re.search(r"\b(faculty|admin|manager|doctor|teacher|staff|moderator|instructor|vendor|courier)\b", lower)
    if role_match and any(k in lower for k in ["dashboard", "role", "page", "portal", "view", "can "]):
        role_name = role_match.group(1)
        affected_areas.extend(["User Roles & RBAC", "Frontend Pages", "Workflow Nodes"])
        summary_parts.append(f"Add/update '{role_name.title()}' role permissions and dedicated {role_name.title()} Dashboard page")
        actions.append({"type": "add_role_page", "role": role_name})

    # 10. Known + Arbitrary Custom Page / Entity Creation
    entity_candidates = [
        ("attendance", "Attendance", [{"name": "student_or_user_id", "type": "integer", "required": True}, {"name": "date", "type": "date", "required": True}, {"name": "status", "type": "string", "required": True, "default": "Present"}, {"name": "remarks", "type": "text", "required": False}]),
        ("feedback", "Feedback", [{"name": "author_name", "type": "string", "required": True}, {"name": "rating", "type": "integer", "required": True, "default": 5}, {"name": "comment", "type": "text", "required": True}]),
        ("announcement", "Announcements", [{"name": "title", "type": "string", "required": True}, {"name": "message", "type": "text", "required": True}, {"name": "audience", "type": "string", "required": True, "default": "All"}]),
        ("certificate", "Certificates", [{"name": "recipient_name", "type": "string", "required": True}, {"name": "course_title", "type": "string", "required": True}, {"name": "issued_date", "type": "date", "required": True}]),
        ("payment", "Payments", [{"name": "reference_id", "type": "string", "required": True}, {"name": "amount", "type": "float", "required": True}, {"name": "status", "type": "string", "required": True, "default": "Paid"}]),
        ("task", "Tasks", [{"name": "title", "type": "string", "required": True}, {"name": "assignee", "type": "string", "required": False}, {"name": "status", "type": "string", "required": True, "default": "Open"}]),
        ("report", "Reports", [{"name": "title", "type": "string", "required": True}, {"name": "category", "type": "string", "required": True}, {"name": "summary", "type": "text", "required": True}]),
    ]

    existing_entity_names = {e["name"] for e in specification.get("data_entities", [])}
    added_entities = set()
    for kw, label, fields in entity_candidates:
        if kw in lower and label.lower() not in existing_entity_names and f"{kw}s" not in existing_entity_names and not remove_match:
            ename = label.lower()
            added_entities.add(ename)
            affected_areas.extend(["Database Schema", "REST APIs", "Frontend Pages", "Workflow"])
            summary_parts.append(f"Create '{ename}' database table, CRUD API endpoints (/api/{ename}), and '{label} Manager' page")
            actions.append(
                {
                    "type": "add_entity",
                    "entity": {
                        "name": ename,
                        "label": label,
                        "description": f"Managed {label.lower()} records added via AI editor.",
                        "fields": [{"name": "id", "type": "integer", "primary_key": True, "required": True}] + fields,
                    },
                }
            )

    # Dynamic arbitrary page/table creation (e.g. "Add a Library Books page with title, author, status")
    if not added_entities and not remove_match:
        custom_page_match = re.search(
            r"(?:add|create|build|make)\s+(?:(?:an|a|new)\s+)*(?:page|tab|section|table|module|manager)\s+(?:(?:called|named|for)\s+)?[\"']?([a-zA-Z0-9_ -]+?)[\"']?(?:\s+with\s+(?:fields?|columns?)?\s*(.+))?$",
            raw,
            flags=re.IGNORECASE,
        ) or re.search(
            r"(?:add|create|build|make)\s+(?:(?:an|a|new)\s+)*([a-zA-Z0-9_ -]{2,35}?)\s+(?:page|tab|table|manager)(?:\s+with\s+(?:fields?|columns?)?\s*(.+))?$",
            raw,
            flags=re.IGNORECASE,
        )
        if custom_page_match:
            label_raw = _clean_phrase(custom_page_match.group(1))
            # Skip if it's purely a role dashboard already handled
            if label_raw and not any(a["type"] == "add_role_page" and a["role"] in label_raw.lower() for a in actions):
                ename = _slug(label_raw)
                if not ename.endswith("s"):
                    ename = f"{ename}s"
                label = " ".join(w.capitalize() for w in label_raw.split())
                if ename not in existing_entity_names:
                    parsed_fields = _parse_field_list(custom_page_match.group(2) or "")
                    if not parsed_fields:
                        parsed_fields = [
                            {"name": "title", "type": "string", "required": True},
                            {"name": "status", "type": "string", "required": True, "default": "Active"},
                            {"name": "notes", "type": "text", "required": False},
                        ]
                    affected_areas.extend(["Database Schema", "REST APIs", "Frontend Pages", "Workflow"])
                    summary_parts.append(f"Create '{ename}' table, REST API (/api/{ename}), and '{label}' page")
                    actions.append(
                        {
                            "type": "add_entity",
                            "entity": {
                                "name": ename,
                                "label": label,
                                "description": f"Custom {label} workspace created via AI Editor.",
                                "fields": [{"name": "id", "type": "integer", "primary_key": True, "required": True}] + parsed_fields,
                            },
                        }
                    )

    # 11. Custom fallback: reflect the user's requested text directly on the website as a live section & feature
    if not actions:
        affected_areas.extend(["Website Dashboard", "Application Specification"])
        summary_parts.append(f"Add custom website section & feature: {raw}")
        actions.append(
            {
                "type": "add_custom_section",
                "section": {
                    "title": "Custom Update",
                    "content": raw,
                    "badge": "AI Editor",
                },
            }
        )
        actions.append({"type": "add_feature_note", "feature": raw})

    return {
        "instruction": instruction,
        "affected_areas": list(dict.fromkeys(affected_areas)),
        "change_summary": "; ".join(summary_parts),
        "actions": actions,
        "requires_regeneration": True,
    }


def apply_modification_plan(
    plan: Dict[str, Any],
    specification: Dict[str, Any],
    design_preferences: Dict[str, Any],
) -> Dict[str, Any]:
    """Mutate a copy of specification and design_preferences according to the approved change plan."""
    spec = dict(specification)
    spec["data_entities"] = list(spec.get("data_entities", []))
    spec["pages"] = list(spec.get("pages", []))
    spec["user_roles"] = list(spec.get("user_roles", []))
    spec["core_features"] = list(spec.get("core_features", []))
    spec["navigation_structure"] = list(spec.get("navigation_structure", []))
    spec["sample_records"] = dict(spec.get("sample_records", {}))
    spec["custom_sections"] = list(spec.get("custom_sections", []))
    prefs = dict(design_preferences or spec.get("design_preferences", {}))

    for action in plan.get("actions", []):
        atype = action.get("type")
        if atype == "set_app_name":
            spec["app_name"] = action["app_name"]
        elif atype == "set_hero_title":
            spec["hero_title"] = action["hero_title"]
        elif atype == "set_tagline":
            spec["purpose"] = action["tagline"]
        elif atype == "add_custom_section":
            sec = action["section"]
            if sec not in spec["custom_sections"]:
                spec["custom_sections"].insert(0, sec)
        elif atype == "update_design":
            prefs.update(action.get("preferences", {}))
            spec["design_preferences"] = prefs
        elif atype == "enable_search":
            if "Live Search & Multi-Field Filtering" not in spec["core_features"]:
                spec["core_features"].append("Live Search & Multi-Field Filtering")
        elif atype == "add_notifications":
            spec["external_apis_enabled"] = True
            if "Automated Email & Event Notifications" not in spec["core_features"]:
                spec["core_features"].append("Automated Email & Event Notifications")
        elif atype == "add_field":
            ename = action["entity_name"]
            new_field = action["field"]
            for idx, ent in enumerate(spec["data_entities"]):
                if ent["name"] == ename:
                    fields = list(ent.get("fields", []))
                    if not any(f["name"] == new_field["name"] for f in fields):
                        fields.append(new_field)
                        spec["data_entities"][idx] = {**ent, "fields": fields}
                    break
        elif atype == "remove_page":
            target = action["target"]
            spec["pages"] = [
                p for p in spec["pages"]
                if target not in p.get("name", "").lower()
                and target not in p.get("route", "").lower()
                and target not in (p.get("entity") or "").lower()
            ]
            spec["navigation_structure"] = [
                n for n in spec["navigation_structure"]
                if target not in n.get("label", "").lower() and target not in n.get("route", "").lower()
            ]
        elif atype == "add_role_page":
            role = action["role"]
            if not any(r["name"] == role for r in spec["user_roles"]):
                spec["user_roles"].append(
                    {"name": role, "label": role.title(), "permissions": [f"{role}_dashboard", "manage_records"]}
                )
            route = f"/{role}-dashboard"
            if not any(p["route"] == route for p in spec["pages"]):
                spec["pages"].append(
                    {
                        "id": f"page_{role}_dashboard",
                        "name": f"{role.title()} Dashboard",
                        "route": route,
                        "role_access": [role, "admin"],
                        "type": "dashboard",
                        "description": f"Dedicated operational workspace for {role.title()} users.",
                    }
                )
                spec["navigation_structure"].append(
                    {"label": f"{role.title()} Hub", "route": route, "icon": "dashboard"}
                )
        elif atype == "add_entity":
            ent = action["entity"]
            ename = ent["name"]
            if not any(e["name"] == ename for e in spec["data_entities"]):
                spec["data_entities"].append(ent)
                page_route = f"/{ename}"
                spec["pages"].append(
                    {
                        "id": f"page_{ename}",
                        "name": f"{ent['label']} Manager",
                        "route": page_route,
                        "role_access": [r["name"] for r in spec["user_roles"]],
                        "type": "crud_table",
                        "entity": ename,
                        "description": f"Create, search, update, and manage {ent['label'].lower()}.",
                    }
                )
                spec["navigation_structure"].append({"label": ent["label"], "route": page_route, "icon": "crud_table"})
                spec["core_features"].append(f"Full CRUD & validation for {ent['label']}")
                sample_row = {"id": 1}
                for f in ent["fields"]:
                    if f["name"] != "id":
                        sample_row[f["name"]] = f.get("default", f"Sample {f['name']}")
                spec["sample_records"][ename] = [sample_row]
        elif atype == "add_feature_note":
            feat = action.get("feature")
            if feat and feat not in spec["core_features"]:
                spec["core_features"].append(feat)

    return {"specification": spec, "design_preferences": prefs}
