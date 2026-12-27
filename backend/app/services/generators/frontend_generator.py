import json
from typing import Any, Dict, List

from app.services.design_themes import get_theme_preset


def generate_frontend_bundle(specification: Dict[str, Any], design_preferences: Dict[str, Any] = None) -> Dict[str, Any]:
    """
    Generate:
    1. Controlled UI Registry JSON (`ui_spec`) for safe sandboxed preview rendering.
    2. Complete production-style Next.js + React + TypeScript + Tailwind source files (`artifacts`).
    """
    prefs = design_preferences or specification.get("design_preferences", {})
    theme = prefs.get("theme", "accenture-corporate-blue")
    preset = get_theme_preset(theme)
    accent = prefs.get("accent_color") or preset["accent_color"]
    secondary = prefs.get("secondary_color") or preset["secondary_color"]
    highlight = prefs.get("highlight_color") or preset["highlight_color"]
    font = prefs.get("font") or preset["font"]
    font_scale = prefs.get("font_scale", "standard")
    layout = prefs.get("layout") or preset["layout"]
    card_style = prefs.get("card_style") or preset["card_style"]
    button_style = prefs.get("button_style") or preset["button_style"]
    border_radius = prefs.get("border_radius") or preset["border_radius"]
    density = prefs.get("density") or preset["density"]
    shadow_glow = prefs.get("shadow_glow") or preset["shadow_glow"]
    glass_opacity = prefs.get("glass_opacity", preset.get("glass_opacity", 75))
    background_effect = prefs.get("background_effect") or preset["background_effect"]
    animations_enabled = prefs.get("animations_enabled", True)
    striped_tables = prefs.get("striped_tables", False)
    hero_enabled = prefs.get("hero_enabled", True)
    dark_mode_toggle = prefs.get("dark_mode_toggle", True)
    show_role_switcher = prefs.get("show_role_switcher", True)
    footer_text = prefs.get("footer_text", "")

    app_name = specification.get("app_name", "Generated App")
    entities = specification.get("data_entities", [])
    domain_entities = [e for e in entities if e.get("name") != "users"]
    pages = specification.get("pages", [])
    roles = specification.get("user_roles", [])

    # Build Safe Controlled Component Registry JSON
    ui_pages: List[Dict[str, Any]] = []
    for page in pages:
        ptype = page.get("type", "dashboard")
        if ptype == "dashboard":
            kpis = [
                {"label": f"Total {ent['label']}", "entity": ent["name"], "metric": "count", "color": accent}
                for ent in domain_entities[:3]
            ]
            kpis.append({"label": "Active Roles", "value": str(len(roles)), "color": secondary})
            ui_pages.append(
                {
                    "id": page["id"],
                    "name": page["name"],
                    "route": page["route"],
                    "type": "dashboard",
                    "kpis": kpis,
                    "chart": {
                        "title": f"{app_name} Activity Overview",
                        "series": [
                            {"label": ent["label"], "entity": ent["name"]} for ent in domain_entities[:4]
                        ],
                    },
                    "quick_actions": [
                        {"label": f"Add {ent['label']}", "target_route": f"/{ent['name']}"}
                        for ent in domain_entities[:2]
                    ],
                }
            )
        elif ptype == "crud_table":
            ent_name = page.get("entity")
            ent_obj = next((e for e in entities if e["name"] == ent_name), None)
            fields = [
                f
                for f in (ent_obj.get("fields", []) if ent_obj else [])
                if not f.get("primary_key") and not f.get("secret") and f["name"] != "created_at"
            ]
            ui_pages.append(
                {
                    "id": page["id"],
                    "name": page["name"],
                    "route": page["route"],
                    "type": "crud_table",
                    "entity": ent_name,
                    "columns": [f["name"] for f in fields],
                    "form_fields": fields,
                    "searchable": True,
                    "allow_create": True,
                    "allow_edit": True,
                    "allow_delete": True,
                }
            )
        else:
            ui_pages.append(page)

    ui_spec = {
        "app_name": app_name,
        "hero_title": specification.get("hero_title") or app_name,
        "tagline": specification.get("purpose", ""),
        "footer_text": footer_text,
        "custom_sections": specification.get("custom_sections", []),
        "theme": {
            "mode": theme,
            "accent_color": accent,
            "secondary_color": secondary,
            "highlight_color": highlight,
            "glass_opacity": glass_opacity,
            "font": font,
            "font_scale": font_scale,
            "layout": layout,
            "card_style": card_style,
            "button_style": button_style,
            "border_radius": border_radius,
            "density": density,
            "shadow_glow": shadow_glow,
            "background_effect": background_effect,
            "animations_enabled": animations_enabled,
            "striped_tables": striped_tables,
            "hero_enabled": hero_enabled,
            "dark_mode_toggle": dark_mode_toggle,
            "show_role_switcher": show_role_switcher,
        },
        "roles": roles,
        "features": specification.get("core_features", []),
        "navigation": specification.get("navigation_structure", []),
        "pages": ui_pages,
    }

    # Generate clean Next.js + React + TypeScript source code files
    artifacts: List[Dict[str, str]] = []

    artifacts.append(
        {
            "artifact_type": "frontend_spec",
            "artifact_name": "ui_spec.json",
            "artifact_content": json.dumps(ui_spec, indent=2),
        }
    )

    artifacts.append(
        {
            "artifact_type": "frontend_code",
            "artifact_name": "frontend/package.json",
            "artifact_content": json.dumps(
                {
                    "name": app_name.lower().replace(" ", "-"),
                    "version": "1.0.0",
                    "private": True,
                    "scripts": {
                        "dev": "next dev",
                        "build": "next build",
                        "start": "next start",
                        "lint": "next lint",
                    },
                    "dependencies": {
                        "next": "^14.2.5",
                        "react": "^18.3.1",
                        "react-dom": "^18.3.1",
                        "lucide-react": "^0.400.0",
                        "zod": "^3.23.8",
                    },
                    "devDependencies": {
                        "typescript": "^5.5.2",
                        "@types/node": "^20.14.10",
                        "@types/react": "^18.3.3",
                        "tailwindcss": "^3.4.6",
                        "autoprefixer": "^10.4.19",
                        "postcss": "^8.4.39",
                    },
                },
                indent=2,
            ),
        }
    )

    radius_px = "6px" if border_radius == "sharp" else ("24px" if border_radius == "pill" else "16px")
    glass_surface = preset.get("glass_surface", "rgba(255, 255, 255, 0.04)")
    success_accent = preset.get("success_accent", "#A3E635")
    artifacts.append(
        {
            "artifact_type": "frontend_code",
            "artifact_name": "frontend/src/app/globals.css",
            "artifact_content": f'''@tailwind base;
@tailwind components;
@tailwind utilities;

:root {{
  --app-theme: "{theme}";
  --app-bg: {preset["bg"]};
  --app-sidebar-bg: {preset["sidebar_bg"]};
  --app-card-bg: {preset["card_bg"]};
  --app-glass-surface: {glass_surface};
  --app-text: {preset["text"]};
  --app-muted: {preset["muted"]};
  --app-border: {preset["border"]};
  --app-primary: {accent};
  --app-secondary: {secondary};
  --app-highlight: {highlight};
  --app-success: {success_accent};
  --app-radius: {radius_px};
  --app-glass-opacity: {glass_opacity}%;
}}

body {{
  background-color: var(--app-bg);
  background-image: radial-gradient(circle at 18% 12%, rgba(139, 92, 246, 0.14), transparent 42%), radial-gradient(circle at 82% 85%, rgba(168, 85, 247, 0.10), transparent 46%);
  color: var(--app-text);
  font-family: {font}, ui-sans-serif, system-ui, sans-serif;
}}
''',
        }
    )

    # API Client file
    artifacts.append(
        {
            "artifact_type": "frontend_code",
            "artifact_name": "frontend/src/lib/api.ts",
            "artifact_content": f'''const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function apiRequest<T>(path: string, options: RequestInit = {{}}): Promise<T> {{
  const token = typeof window !== "undefined" ? localStorage.getItem("app_token") : null;
  const headers: Record<string, string> = {{
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {{}}),
  }};
  if (token) {{
    headers["Authorization"] = `Bearer ${{token}}`;
  }}
  const res = await fetch(`${{API_BASE}}${{path}}`, {{ ...options, headers }});
  if (!res.ok) {{
    const err = await res.json().catch(() => ({{ detail: "Request failed" }}));
    throw new Error(err.detail || `HTTP ${{res.status}}`);
  }}
  return res.json();
}}
''',
        }
    )

    # Main Dashboard Page
    nav_links = "\n".join(
        f'          <a key="{p["route"]}" href="{p["route"]}" className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/10">{p["name"]}</a>'
        for p in pages
        if p.get("type") != "auth"
    )
    kpi_cards = "\n".join(
        f'          <div className="border p-5" style={{{{ backgroundColor: "var(--app-card-bg)", borderColor: "var(--app-border)", borderRadius: "var(--app-radius)" }}}}><p className="text-xs" style={{{{ color: "var(--app-muted)" }}}}>{ent["label"]}</p><p className="mt-2 text-2xl font-bold" style={{{{ color: "var(--app-primary)" }}}}>{{counts.{ent["name"]} ?? 0}}</p></div>'
        for ent in domain_entities[:4]
    )

    artifacts.append(
        {
            "artifact_type": "frontend_code",
            "artifact_name": "frontend/src/app/dashboard/page.tsx",
            "artifact_content": f'''"use client";
import React, {{ useEffect, useState }} from "react";
import {{ apiRequest }} from "@/lib/api";

export default function DashboardPage() {{
  const [counts, setCounts] = useState<Record<string, number>>({{}});
  const [loading, setLoading] = useState(true);

  useEffect(() => {{
    async function loadSummary() {{
      try {{
        const results: Record<string, number> = {{}};
        {chr(10).join(f'        const {ent["name"]}Data = await apiRequest<{{ total: number }}>("/api/{ent["name"]}").catch(() => ({{ total: 0 }})); results["{ent["name"]}"] = {ent["name"]}Data.total ?? 0;' for ent in domain_entities[:4])}
        setCounts(results);
      }} finally {{
        setLoading(false);
      }}
    }}
    loadSummary();
  }}, []);

  return (
    <div className="min-h-screen flex" style={{{{ backgroundColor: "var(--app-bg)", color: "var(--app-text)" }}}}>
      <aside className="w-64 border-r p-5" style={{{{ backgroundColor: "var(--app-sidebar-bg)", borderColor: "var(--app-border)" }}}}>
        <h1 className="text-lg font-bold" style={{{{ color: "var(--app-primary)" }}}}>{app_name}</h1>
        <nav className="mt-6 space-y-1">
{nav_links}
        </nav>
      </aside>
      <main className="flex-1 p-8">
        <h2 className="text-2xl font-semibold">Dashboard Overview</h2>
        <p className="mt-1 text-sm" style={{{{ color: "var(--app-muted)" }}}}>{specification.get("purpose", "")}</p>
        {{loading ? (
          <p className="mt-8" style={{{{ color: "var(--app-muted)" }}}}>Loading workspace metrics...</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
{kpi_cards}
          </div>
        )}}
      </main>
    </div>
  );
}}
''',
        }
    )

    # Generate CRUD page component for each domain entity
    for ent in domain_entities:
        ename = ent["name"]
        elabel = ent.get("label", ename.title())
        fields = [f for f in ent.get("fields", []) if not f.get("primary_key") and not f.get("secret") and f["name"] != "created_at"]
        zod_fields = "\n".join(
            f'  {f["name"]}: z.{"number()" if f.get("type") in ("integer", "float") else ("boolean()" if f.get("type") == "boolean" else "string().min(1)")}{".optional()" if not f.get("required") else ""},'
            for f in fields
        )
        artifacts.append(
            {
                "artifact_type": "frontend_code",
                "artifact_name": f"frontend/src/app/{ename}/page.tsx",
                "artifact_content": f'''"use client";
import React, {{ useEffect, useState }} from "react";
import {{ z }} from "zod";
import {{ apiRequest }} from "@/lib/api";

const recordSchema = z.object({{
{zod_fields}
}});

export default function {ename.title().replace("_", "")}Page() {{
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function fetchItems() {{
    try {{
      const data = await apiRequest<{{ items: any[] }}>(`/api/{ename}?search=${{encodeURIComponent(search)}}`);
      setItems(data.items || []);
    }} catch (err: any) {{
      setError(err.message);
    }}
  }}

  useEffect(() => {{
    fetchItems();
  }}, [search]);

  return (
    <div className="min-h-screen bg-slate-950 p-8 text-slate-100">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{elabel}</h1>
        <input
          value={{search}}
          onChange={{(e) => setSearch(e.target.value)}}
          placeholder="Search {elabel.lower()}..."
          className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm"
        />
      </div>
      {{error && <div className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{{error}}</div>}}
      <div className="mt-6 overflow-x-auto rounded-xl border border-white/10 bg-slate-900/60">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 text-slate-400">
            <tr>
              {"".join(f'<th className="px-4 py-3">{f["name"]}</th>' for f in fields[:5])}
            </tr>
          </thead>
          <tbody>
            {{items.map((row, idx) => (
              <tr key={{row.id ?? idx}} className="border-b border-white/5">
                {"".join(f'<td className="px-4 py-3">{{String(row.{f["name"]} ?? "-")}}</td>' for f in fields[:5])}
              </tr>
            ))}}
          </tbody>
        </table>
      </div>
    </div>
  );
}}
''',
            }
        )

    # Login page
    artifacts.append(
        {
            "artifact_type": "frontend_code",
            "artifact_name": "frontend/src/app/login/page.tsx",
            "artifact_content": f'''"use client";
import React, {{ useState }} from "react";
import {{ apiRequest }} from "@/lib/api";

export default function LoginPage() {{
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {{
    e.preventDefault();
    setError(null);
    try {{
      const res = await apiRequest<{{ access_token: string }}>("/api/auth/login", {{
        method: "POST",
        body: JSON.stringify({{ email, password }}),
      }});
      localStorage.setItem("app_token", res.access_token);
      window.location.href = "/dashboard";
    }} catch (err: any) {{
      setError(err.message);
    }}
  }}

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
      <form onSubmit={{handleSubmit}} className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/80 p-8 space-y-4">
        <h1 className="text-2xl font-bold">{app_name}</h1>
        <p className="text-sm text-slate-400">Sign in to continue</p>
        {{error && <div className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{{error}}</div>}}
        <input type="email" required value={{email}} onChange={{(e) => setEmail(e.target.value)}} placeholder="Email" className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2" />
        <input type="password" required value={{password}} onChange={{(e) => setPassword(e.target.value)}} placeholder="Password" className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2" />
        <button type="submit" className="w-full rounded-lg py-2.5 font-medium text-white" style={{{{ backgroundColor: "{accent}" }}}}>Sign In</button>
      </form>
    </div>
  );
}}
''',
        }
    )

    return {"ui_spec": ui_spec, "artifacts": artifacts}
