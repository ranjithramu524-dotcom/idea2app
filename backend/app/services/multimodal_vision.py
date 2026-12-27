import base64
import re
import struct
from typing import Any, Dict, List, Optional, Tuple

from app.services.domain_blueprint import build_structured_specification, generate_clarification_questions
from app.services.llm_client import call_llm_vision_json

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_MIMES = {"image/png", "image/jpeg", "image/jpg", "image/webp"}


def parse_image_dimensions(raw: bytes, mime: str) -> Tuple[int, int]:
    """Extract width and height from PNG, JPEG, or WEBP headers safely without external image libs."""
    try:
        if mime == "image/png" and len(raw) >= 24 and raw[:8] == b"\x89PNG\r\n\x1a\n":
            w, h = struct.unpack(">II", raw[16:24])
            return int(w), int(h)
        if mime in ("image/jpeg", "image/jpg") and len(raw) >= 4 and raw[:2] == b"\xff\xd8":
            idx = 2
            while idx + 9 < len(raw):
                if raw[idx] != 0xFF:
                    idx += 1
                    continue
                marker = raw[idx + 1]
                if marker in (0xC0, 0xC1, 0xC2):
                    h, w = struct.unpack(">HH", raw[idx + 5 : idx + 9])
                    return int(w), int(h)
                if marker in (0xD8, 0xD9) or (0xD0 <= marker <= 0xD7):
                    idx += 2
                    continue
                seg_len = struct.unpack(">H", raw[idx + 2 : idx + 4])[0]
                if seg_len < 2:
                    break
                idx += 2 + seg_len
        if mime == "image/webp" and len(raw) >= 30 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
            chunk = raw[12:16]
            if chunk == b"VP8X":
                w = 1 + int.from_bytes(raw[24:27], "little")
                h = 1 + int.from_bytes(raw[27:30], "little")
                return w, h
    except Exception:
        pass
    return 1280, 800


def validate_image_data_url(data_url: str) -> Tuple[bytes, str, int, int]:
    """Validate base64 data URI MIME type and size, returning (raw_bytes, mime, width, height)."""
    match = re.match(r"^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$", data_url.strip(), flags=re.DOTALL)
    if not match:
        raise ValueError("Invalid image format. Upload a PNG, JPEG, or WEBP image.")
    mime = match.group(1).lower()
    if mime not in ALLOWED_IMAGE_MIMES:
        raise ValueError(f"Unsupported image MIME type '{mime}'. Allowed: PNG, JPEG, WEBP.")
    try:
        raw = base64.b64decode(match.group(2), validate=True)
    except Exception as exc:
        raise ValueError("Corrupted base64 image payload.") from exc
    if len(raw) > MAX_IMAGE_BYTES:
        raise ValueError("Image exceeds maximum allowed size of 5 MB.")
    w, h = parse_image_dimensions(raw, mime)
    return raw, mime, w, h


async def analyze_screenshots(
    screenshots: List[Dict[str, Any]],
    prompt: str = "",
    app_type: str = "Full-Stack Web App",
    design_style: str = "aurora-glass",
    user=None,
) -> Dict[str, Any]:
    """
    Analyze uploaded screenshot(s) using a Vision LLM when configured,
    or a deterministic metadata + prompt visual architecture analyzer in Demo mode.
    """
    validated_images: List[Dict[str, Any]] = []
    image_urls: List[str] = []

    for shot in screenshots[:4]:
        data_url = shot.get("data_url", "")
        raw, mime, w, h = validate_image_data_url(data_url)
        aspect = round(w / max(1, h), 2)
        orientation = "mobile-portrait" if aspect < 0.85 else ("tablet" if aspect < 1.2 else "desktop-wide")
        validated_images.append(
            {
                "filename": shot.get("filename", "reference.png"),
                "mime_type": mime,
                "size_kb": max(1, round(len(raw) / 1024)),
                "width": w,
                "height": h,
                "orientation": orientation,
            }
        )
        image_urls.append(data_url)

    # Attempt real Vision LLM analysis when API key is configured
    vision_system = (
        "You are Idea2App's UI/UX Vision Architect. Inspect the provided UI screenshot(s) and return a JSON object with: "
        "'layout_type' ('sidebar-dashboard'|'topnav-saas'|'bento-grid'), "
        "'detected_sections' (list of strings: e.g. 'Sidebar Navigation', 'Header Bar', 'KPI Cards', 'Data Table', 'Form Modal'), "
        "'detected_components' (list of strings: e.g. 'Search Input', 'Action Button', 'Analytics Chart', 'Auth Form'), "
        "'color_palette' ({'theme': string, 'accent_color': hex, 'secondary_color': hex, 'surface_mode': 'dark'|'light'}), "
        "'typography_style' (string), 'responsive_patterns' (list of strings), 'inferred_app_description' (string)."
    )
    vision_user = f"App Type: {app_type}\nPreferred Style: {design_style}\nAdditional User Requirements: {prompt or 'Recreate functional full-stack app from screenshot.'}"
    llm_vision, vision_mode, vision_err = await call_llm_vision_json(
        vision_system, vision_user, image_urls, user=user
    )

    combined_hints = f"{prompt} {' '.join(i['filename'] for i in validated_images)}".lower()
    primary_img = validated_images[0] if validated_images else {"orientation": "desktop-wide", "width": 1280, "height": 800}

    # Deterministic fallback / enrichment
    layout_type = (llm_vision or {}).get("layout_type") or (
        "topnav-saas"
        if any(k in combined_hints for k in ["landing", "store", "shop", "food", "ordering", "booking"])
        else ("bento-grid" if "bento" in combined_hints or "analytics" in combined_hints else "sidebar-dashboard")
    )

    detected_sections = (llm_vision or {}).get("detected_sections") or [
        "Navigation Sidebar" if layout_type == "sidebar-dashboard" else "Top Navigation Header",
        "Hero / Workspace Summary Banner",
        "KPI Metric Cards Grid",
        "Interactive Analytics & Progress Bars",
        "Searchable Data Table & Action Toolbar",
        "Create / Edit Modal Form",
        "Responsive Footer",
    ]
    detected_components = (llm_vision or {}).get("detected_components") or [
        "Navigation Menu",
        "KPI Stat Card",
        "Search & Filter Input",
        "Primary CTA Button",
        "CRUD Data Table",
        "Modal Form Drawer",
        "Role Switcher",
        "Toast Notification",
    ]
    if any(k in combined_hints for k in ["upload", "resume", "file", "document"]):
        if "File Upload Dropzone" not in detected_components:
            detected_components.append("File Upload Dropzone")
    if any(k in combined_hints for k in ["login", "auth", "register", "signup"]):
        if "Authentication Form" not in detected_components:
            detected_components.append("Authentication Form")

    palette_map = {
        "aurora-glass": {"theme": "aurora-glass", "accent_color": "#8b5cf6", "secondary_color": "#06b6d4", "card_style": "glassmorphism"},
        "midnight-cyan": {"theme": "midnight-cyan", "accent_color": "#06b6d4", "secondary_color": "#3b82f6", "card_style": "glassmorphism"},
        "emerald-fintech": {"theme": "emerald-fintech", "accent_color": "#10b981", "secondary_color": "#06b6d4", "card_style": "neumorphic-glow"},
        "sunset-coral": {"theme": "sunset-coral", "accent_color": "#f43f5e", "secondary_color": "#f59e0b", "card_style": "glassmorphism"},
        "minimal-light": {"theme": "minimal-light", "accent_color": "#6366f1", "secondary_color": "#0ea5e9", "card_style": "minimal-border"},
    }
    chosen_palette = (llm_vision or {}).get("color_palette") or palette_map.get(design_style, palette_map["aurora-glass"])
    if "card_style" not in chosen_palette:
        chosen_palette["card_style"] = "glassmorphism"

    inferred_desc = (llm_vision or {}).get("inferred_app_description") or (
        prompt.strip()
        or f"Full-stack {app_type} reconstructed from visual reference ({primary_img['filename']}, {primary_img['width']}x{primary_img['height']}) with responsive navigation, KPI analytics, and CRUD management."
    )

    spec_preview = build_structured_specification(
        prompt=inferred_desc,
        app_type=app_type,
        design_preferences={
            **chosen_palette,
            "layout": layout_type,
            "font": "Space Grotesk" if "modern" in combined_hints else "Inter",
            "hero_enabled": True,
            "dark_mode_toggle": True,
        },
    )

    return {
        "vision_mode": vision_mode,
        "vision_notice": vision_err,
        "images": validated_images,
        "layout_type": layout_type,
        "detected_sections": detected_sections,
        "detected_components": detected_components,
        "color_palette": chosen_palette,
        "typography_style": (llm_vision or {}).get("typography_style") or "Modern Geometric Sans (Inter / Space Grotesk)",
        "responsive_patterns": (llm_vision or {}).get("responsive_patterns")
        or [
            f"Source reference aspect detected as {primary_img['orientation']} ({primary_img['width']}x{primary_img['height']})",
            "Adaptive Desktop Sidebar / Mobile Drawer Header",
            "Responsive Multi-Column KPI & Bento Grids",
        ],
        "inferred_description": inferred_desc,
        "suggested_specification": spec_preview,
    }


def compare_visual_reference(
    vision_analysis: Optional[Dict[str, Any]],
    ui_spec: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Compute a measurable Visual Similarity Evaluation between an uploaded screenshot analysis
    and the generated application's ui_spec.json.
    """
    if not vision_analysis:
        return {
            "has_reference": False,
            "similarity_score": 0,
            "message": "No screenshot reference uploaded for this project yet.",
        }

    ui = ui_spec or {}
    theme = ui.get("theme", {})
    pages = ui.get("pages", [])

    ref_layout = vision_analysis.get("layout_type", "sidebar-dashboard")
    gen_layout = theme.get("layout", "sidebar-dashboard")
    layout_match = ref_layout == gen_layout

    ref_palette = vision_analysis.get("color_palette", {})
    gen_accent = (theme.get("accent_color") or "").lower()
    ref_accent = (ref_palette.get("accent_color") or "").lower()
    color_match = bool(gen_accent and ref_accent and gen_accent == ref_accent) or (
        theme.get("mode") == ref_palette.get("theme")
    )

    # Check which detected components exist in the generated UI spec
    has_dashboard = any(p.get("type") == "dashboard" for p in pages)
    has_crud = any(p.get("type") == "crud_table" for p in pages)
    has_auth = any(p.get("type") == "auth" for p in pages)
    has_upload = any(p.get("type") == "file_upload" for p in pages)
    has_hero = theme.get("hero_enabled", True)

    detected_comps = vision_analysis.get("detected_components", [])
    matched_comps: List[str] = []
    missing_comps: List[str] = []

    for comp in detected_comps:
        cl = comp.lower()
        ok = True
        if "chart" in cl or "kpi" in cl or "analytics" in cl:
            ok = has_dashboard
        elif "table" in cl or "search" in cl or "form" in cl or "modal" in cl:
            ok = has_crud
        elif "auth" in cl or "login" in cl:
            ok = has_auth
        elif "upload" in cl or "file" in cl:
            ok = has_upload
        elif "hero" in cl:
            ok = has_hero

        if ok:
            matched_comps.append(comp)
        else:
            missing_comps.append(comp)

    comp_ratio = len(matched_comps) / max(1, len(detected_comps))
    score = int(
        (30 if layout_match else 12)
        + (25 if color_match else 10)
        + round(comp_ratio * 45)
    )
    score = max(0, min(100, score))

    layout_diffs: List[str] = []
    if not layout_match:
        layout_diffs.append(f"Reference uses '{ref_layout}' while generated UI currently uses '{gen_layout}'.")
    if not color_match:
        layout_diffs.append(f"Reference accent '{ref_accent}' differs from generated accent '{gen_accent}'.")
    if not has_hero:
        layout_diffs.append("Hero welcome banner is currently hidden in generated UI.")

    suggestions: List[Dict[str, str]] = []
    if not layout_match:
        suggestions.append(
            {
                "section": "layout",
                "label": f"Match Reference Layout ({ref_layout})",
                "instruction": f"Switch navigation layout to {ref_layout}",
            }
        )
    if not color_match:
        suggestions.append(
            {
                "section": "theme",
                "label": "Sync Reference Color Palette",
                "instruction": f"Apply {ref_palette.get('theme', 'aurora-glass')} theme",
            }
        )
    for mc in missing_comps[:2]:
        suggestions.append(
            {
                "section": mc.lower().replace(" ", "_"),
                "label": f"Add {mc}",
                "instruction": f"Add {mc} to the application",
            }
        )

    return {
        "has_reference": True,
        "similarity_score": score,
        "layout_match": layout_match,
        "color_match": color_match,
        "reference_layout": ref_layout,
        "generated_layout": gen_layout,
        "matched_components": matched_comps,
        "missing_components": missing_comps,
        "layout_differences": layout_diffs,
        "suggested_improvements": suggestions,
        "regeneratable_sections": ["hero", "navigation", "theme", "tables"],
    }


def analyze_voice_transcript(
    transcript_text: str,
    app_type: str = "Full-Stack Web App",
    design_preferences: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Convert spoken natural-language transcript into structured requirements and clarification check."""
    cleaned = re.sub(r"\s+", " ", transcript_text).strip()
    clarify = generate_clarification_questions(cleaned)
    spec = build_structured_specification(
        prompt=cleaned,
        app_type=app_type,
        design_preferences=design_preferences,
    )
    return {
        "transcript": cleaned,
        "clarity": clarify,
        "extracted_specification": spec,
        "summary": {
            "roles_detected": [r["label"] for r in spec.get("user_roles", [])],
            "pages_detected": [p["name"] for p in spec.get("pages", [])],
            "entities_detected": [e["label"] for e in spec.get("data_entities", [])],
        },
    }
