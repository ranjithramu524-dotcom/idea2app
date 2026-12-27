"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  Check,
  LayoutDashboard,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  NAMED_COLOR_SWATCHES,
  THEME_PRESETS,
  ThemePresetDefinition,
  generateComplementaryColors,
  getAccessibleTextColor,
  getContrastRatio,
  getThemePreset,
  resolveSurfacePalette,
} from "@/lib/themes";

export interface DesignStudioConfig {
  theme: string;
  accent_color: string;
  secondary_color: string;
  highlight_color: string;
  font: string;
  layout: string;
  card_style: string;
  button_style: string;
  border_radius: string;
  density: string;
  shadow_glow: string;
  glass_opacity: number;
  background_effect: string;
}

export default function ThemeCustomizerStudio({
  config,
  onChange,
  promptContext = "",
  appTypeContext = "Full-Stack Web App",
}: {
  config: DesignStudioConfig;
  onChange: (next: DesignStudioConfig) => void;
  promptContext?: string;
  appTypeContext?: string;
}) {
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [colorSlot, setColorSlot] = useState<"accent_color" | "secondary_color" | "highlight_color">("accent_color");
  const [previewLightMode, setPreviewLightMode] = useState<boolean | null>(null);
  const [previewScreen, setPreviewScreen] = useState<"dashboard" | "auth">("dashboard");
  const [previewSelect, setPreviewSelect] = useState("All Roles");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiRationale, setAiRationale] = useState<string | null>(null);
  const [previewSearch, setPreviewSearch] = useState("");
  const [previewButtonState, setPreviewButtonState] = useState<"default" | "hover" | "focus" | "active">("default");

  const activePreset = useMemo(() => getThemePreset(config.theme), [config.theme]);
  const surface = useMemo(() => resolveSurfacePalette(config.theme, previewLightMode), [config.theme, previewLightMode]);

  const categories = ["All", "Enterprise", "AI & Tech", "Glass", "Dark", "Light"];
  const visibleThemes = THEME_PRESETS.filter(
    (t) => categoryFilter === "All" || t.category === categoryFilter
  );

  function selectThemePreset(preset: ThemePresetDefinition) {
    setPreviewLightMode(null);
    setAiRationale(null);
    onChange({
      theme: preset.id,
      accent_color: preset.accent_color,
      secondary_color: preset.secondary_color,
      highlight_color: preset.highlight_color,
      font: preset.font,
      layout: preset.layout,
      card_style: preset.card_style,
      button_style: preset.button_style,
      border_radius: preset.border_radius,
      density: preset.density,
      shadow_glow: preset.shadow_glow,
      glass_opacity: preset.glass_opacity,
      background_effect: preset.background_effect,
    });
  }

  function applyColorToSlot(hex: string) {
    onChange({ ...config, [colorSlot]: hex });
  }

  function handleHarmonize() {
    const comp = generateComplementaryColors(config.accent_color);
    onChange({
      ...config,
      secondary_color: comp.secondary_color,
      highlight_color: comp.highlight_color,
    });
  }

  async function handleAiRecommend() {
    setAiBusy(true);
    try {
      const res = await apiFetch<any>("/api/ai/recommend-theme", {
        method: "POST",
        body: JSON.stringify({
          prompt: `${promptContext} ${appTypeContext}`.trim() || "Modern full-stack web application",
        }),
      });
      if (res?.design_preferences) {
        setPreviewLightMode(null);
        setAiRationale(`${res.recommended_theme_name}: ${res.rationale}`);
        onChange({ ...config, ...res.design_preferences });
      }
    } catch {
      // ignore gracefully if prompt is empty
    } finally {
      setAiBusy(false);
    }
  }

  const primaryTextOnAccent = getAccessibleTextColor(config.accent_color);
  const contrastScore = getContrastRatio(config.accent_color, primaryTextOnAccent);
  const surfaceTextContrast = getContrastRatio(surface.bg, surface.text);

  const radiusPx =
    config.border_radius === "sharp" ? "6px" : config.border_radius === "pill" ? "20px" : "14px";
  const btnRadiusClass =
    config.button_style === "soft-pill"
      ? "rounded-full"
      : config.button_style === "sharp-tech"
        ? "rounded-md"
        : "rounded-xl";
  const blurVal = config.card_style === "glassmorphism" ? Math.round((config.glass_opacity / 100) * 18) : 0;

  return (
    <div className="space-y-5 rounded-2xl border border-white/10 bg-[#05070d]/85 p-4 sm:p-5">
      {/* Header + AI Recommend Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Palette className="h-4 w-4 text-cyan-400" />
            AI Design Studio — 20 Themes &amp; Color Intelligence
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Select a theme preset, tune Primary / Secondary / Highlight colors, and preview every token live before generating.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAiRecommend}
          disabled={aiBusy}
          className="gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Wand2 className={`h-3.5 w-3.5 ${aiBusy ? "animate-spin" : ""}`} />
          {aiBusy ? "Analyzing Domain..." : "AI Recommend Theme"}
        </button>
      </div>

      {aiRationale && (
        <div className="flex items-start gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-100">
          <Sparkles className="h-4 w-4 text-cyan-300 shrink-0 mt-0.5" />
          <span>{aiRationale}</span>
        </div>
      )}

      {/* 20 Theme Presets Gallery */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">
            20 Premium UI Themes ({activePreset.name})
          </span>
          <div className="flex flex-wrap gap-1 text-[10px]">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  categoryFilter === cat
                    ? "bg-violet-600 text-white font-semibold"
                    : "bg-white/5 text-slate-400 hover:text-white"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5 max-h-56 overflow-y-auto pr-1">
          {visibleThemes.map((t) => {
            const active = config.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectThemePreset(t)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  active
                    ? "border-cyan-400 bg-cyan-500/15 shadow"
                    : "border-white/10 bg-white/[0.02] hover:border-white/25"
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <div className="flex items-center gap-1">
                    <span className="h-3 w-3 rounded-full border border-white/20" style={{ backgroundColor: t.bg }} />
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.accent_color }} />
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.secondary_color }} />
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.highlight_color }} />
                  </div>
                  {active && <Check className="h-3 w-3 text-cyan-300" />}
                </div>
                <p className="text-[11px] font-semibold text-white leading-tight line-clamp-1">{t.name}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{t.isLight ? "Light" : "Dark"} · {t.category}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Advanced Color & Intelligence Controls | Live Preview Frame */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Color Customization + Design Intelligence */}
        <div className="lg:col-span-5 space-y-4 text-xs">
          {/* Primary / Secondary / Highlight Selector */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white">Color Token Editor</span>
              <button
                type="button"
                onClick={handleHarmonize}
                className="inline-flex items-center gap-1 rounded-lg border border-violet-500/35 bg-violet-500/15 px-2 py-1 text-[10px] text-violet-200 hover:bg-violet-500/25"
              >
                <RefreshCw className="h-2.5 w-2.5" /> Auto-Complement
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              {[
                { key: "accent_color" as const, label: "Primary", val: config.accent_color },
                { key: "secondary_color" as const, label: "Secondary", val: config.secondary_color },
                { key: "highlight_color" as const, label: "Highlight", val: config.highlight_color },
              ].map((slot) => (
                <button
                  key={slot.key}
                  type="button"
                  onClick={() => setColorSlot(slot.key)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition ${
                    colorSlot === slot.key
                      ? "border-cyan-400 bg-cyan-500/15 text-white font-semibold"
                      : "border-white/10 bg-black/30 text-slate-300"
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0" style={{ backgroundColor: slot.val }} />
                  <span className="truncate">{slot.label}</span>
                </button>
              ))}
            </div>

            {/* 13 Named Swatches */}
            <div className="grid grid-cols-4 gap-1.5">
              {NAMED_COLOR_SWATCHES.map((sw) => {
                const isSelected = config[colorSlot]?.toUpperCase() === sw.hex.toUpperCase();
                return (
                  <button
                    key={sw.name}
                    type="button"
                    onClick={() => applyColorToSlot(sw.hex)}
                    title={`${sw.name} (${sw.hex})`}
                    className={`flex items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left transition ${
                      isSelected ? "border-white bg-white/15" : "border-white/10 bg-black/30 hover:border-white/30"
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full shrink-0 border border-white/20" style={{ backgroundColor: sw.hex }} />
                    <span className="truncate text-[9px] text-slate-200">{sw.name}</span>
                  </button>
                );
              })}

              {/* Custom HEX Color Picker */}
              <label className="flex items-center gap-1 rounded-lg border border-dashed border-cyan-500/40 bg-cyan-500/10 px-1.5 py-1 cursor-pointer">
                <input
                  type="color"
                  value={config[colorSlot] || "#7C3AED"}
                  onChange={(e) => applyColorToSlot(e.target.value.toUpperCase())}
                  className="h-3.5 w-4 cursor-pointer bg-transparent border-0 p-0"
                />
                <span className="text-[9px] text-cyan-200 font-medium">Custom</span>
              </label>
            </div>

            {/* Direct HEX Input + WCAG Indicator */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10 text-[10px]">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">HEX:</span>
                <input
                  value={config[colorSlot]}
                  onChange={(e) => applyColorToSlot(e.target.value)}
                  className="w-20 rounded border border-white/15 bg-black/40 px-1.5 py-0.5 font-mono text-white"
                />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                WCAG {contrastScore >= 4.5 ? "AA" : "Adaptive"} ({contrastScore}:1) · Surface {surfaceTextContrast}:1
              </span>
            </div>
          </div>

          {/* Intelligent Design Token Overrides */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 grid grid-cols-2 gap-2.5 text-[11px]">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Typography</label>
              <select
                value={config.font}
                onChange={(e) => onChange({ ...config, font: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-white"
              >
                <option value="Inter">Inter Sans</option>
                <option value="Space Grotesk">Space Grotesk</option>
                <option value="Poppins">Poppins Modern</option>
                <option value="JetBrains Mono">JetBrains Mono</option>
                <option value="Georgia">Editorial Serif</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Layout / Sidebar</label>
              <select
                value={config.layout}
                onChange={(e) => onChange({ ...config, layout: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-white"
              >
                <option value="sidebar-dashboard">Sidebar Dashboard</option>
                <option value="topnav-saas">TopNav SaaS Header</option>
                <option value="bento-grid">Bento Grid Modular</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Border Radius</label>
              <select
                value={config.border_radius}
                onChange={(e) => onChange({ ...config, border_radius: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-white"
              >
                <option value="sharp">Sharp (6px)</option>
                <option value="rounded">Rounded (14px)</option>
                <option value="pill">Pill Soft (20px)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Spacing Density</label>
              <select
                value={config.density}
                onChange={(e) => onChange({ ...config, density: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-white"
              >
                <option value="compact">Compact</option>
                <option value="comfortable">Comfortable</option>
                <option value="spacious">Spacious</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Button &amp; Shadow</label>
              <select
                value={config.button_style}
                onChange={(e) => onChange({ ...config, button_style: e.target.value })}
                className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-white"
              >
                <option value="rounded-glow">Rounded Glow</option>
                <option value="soft-pill">Soft Pill</option>
                <option value="sharp-tech">Sharp Tech</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">
                Glass Blur ({config.glass_opacity}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={config.glass_opacity}
                onChange={(e) => onChange({ ...config, glass_opacity: Number(e.target.value) })}
                className="w-full accent-cyan-400 mt-1"
              />
            </div>
          </div>
        </div>

        {/* Right: Realistic Interactive Live Theme Preview Engine */}
        <div className="lg:col-span-7 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-200">
              Live Theme Preview ({surface.isLight ? "Light Surface" : "Dark Surface"})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewScreen("dashboard")}
                className={`rounded-lg px-2 py-1 text-[10px] border ${
                  previewScreen === "dashboard" ? "border-violet-400 bg-violet-500/20 text-white font-semibold" : "border-white/10 text-slate-400"
                }`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => setPreviewScreen("auth")}
                className={`rounded-lg px-2 py-1 text-[10px] border ${
                  previewScreen === "auth" ? "border-violet-400 bg-violet-500/20 text-white font-semibold" : "border-white/10 text-slate-400"
                }`}
              >
                Auth Screen
              </button>
              <button
                type="button"
                onClick={() => setPreviewLightMode(false)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] border ${
                  !surface.isLight ? "border-cyan-400 bg-cyan-500/15 text-cyan-200" : "border-white/10 text-slate-400"
                }`}
              >
                <Moon className="h-3 w-3" /> Dark
              </button>
              <button
                type="button"
                onClick={() => setPreviewLightMode(true)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] border ${
                  surface.isLight ? "border-cyan-400 bg-cyan-500/15 text-cyan-200" : "border-white/10 text-slate-400"
                }`}
              >
                <Sun className="h-3 w-3" /> Light
              </button>
            </div>
          </div>

          <div
            className="relative overflow-hidden rounded-2xl border transition-all duration-200"
            style={{
              backgroundColor: surface.bg,
              color: surface.text,
              borderColor: surface.border,
              fontFamily: config.font,
              boxShadow:
                config.shadow_glow === "neon-glow"
                  ? `0 0 28px ${config.accent_color}33`
                  : config.shadow_glow === "soft"
                    ? "0 10px 30px rgba(0,0,0,0.22)"
                    : "none",
            }}
          >
            {/* Gradient / Grid Background Layer */}
            {config.background_effect === "ambient-orbs" && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="absolute -top-16 -left-16 h-44 w-44 rounded-full blur-3xl" style={{ backgroundColor: `${config.accent_color}40` }} />
                <div className="absolute -bottom-16 -right-16 h-44 w-44 rounded-full blur-3xl" style={{ backgroundColor: `${config.secondary_color}35` }} />
              </div>
            )}
            {config.background_effect === "tech-grid" && (
              <div
                className="pointer-events-none absolute inset-0 opacity-35"
                style={{
                  backgroundImage: `linear-gradient(to right, ${config.accent_color}25 1px, transparent 1px), linear-gradient(to bottom, ${config.accent_color}25 1px, transparent 1px)`,
                  backgroundSize: "24px 24px",
                }}
              />
            )}

            {previewScreen === "auth" ? (
              <div className="relative z-10 flex min-h-[360px] items-center justify-center p-6">
                <div
                  className="w-full max-w-xs border p-5 space-y-3.5"
                  style={{
                    backgroundColor: surface.cardBg,
                    borderColor: surface.border,
                    borderRadius: radiusPx,
                    backdropFilter: blurVal > 0 ? `blur(${blurVal}px)` : undefined,
                  }}
                >
                  <div className="space-y-1 text-center">
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-[9px] font-semibold"
                      style={{
                        backgroundColor: `${surface.successAccent || config.highlight_color}22`,
                        color: surface.successAccent || config.highlight_color,
                      }}
                    >
                      Secure Workspace
                    </span>
                    <h4 className="text-sm font-bold">Welcome back</h4>
                    <p className="text-[11px]" style={{ color: surface.muted }}>
                      Sign in to your dark glass SaaS portal
                    </p>
                  </div>
                  <div className="space-y-2 text-[11px]">
                    <input
                      readOnly
                      value="alex@studio.ai"
                      className="w-full rounded-xl border px-3 py-1.5 outline-none"
                      style={{ backgroundColor: "rgba(255,255,255,0.04)", borderColor: surface.border, color: surface.text }}
                    />
                    <input
                      readOnly
                      type="password"
                      value="••••••••••••"
                      className="w-full rounded-xl border px-3 py-1.5 outline-none"
                      style={{ backgroundColor: "rgba(255,255,255,0.04)", borderColor: surface.border, color: surface.text }}
                    />
                  </div>
                  <div className="space-y-2 pt-1 text-[11px]">
                    <button
                      type="button"
                      className={`w-full py-2 font-bold shadow transition hover:brightness-110 ${btnRadiusClass}`}
                      style={{
                        background: `linear-gradient(135deg, ${config.accent_color}, ${config.secondary_color})`,
                        color: primaryTextOnAccent,
                      }}
                    >
                      Sign In to Workspace
                    </button>
                    <button
                      type="button"
                      className={`w-full border py-1.5 font-medium transition ${btnRadiusClass}`}
                      style={{
                        backgroundColor: "transparent",
                        borderColor: surface.border,
                        color: surface.text,
                      }}
                    >
                      Continue with SSO
                    </button>
                  </div>
                </div>
              </div>
            ) : (
            <div className={`relative z-10 flex ${config.layout === "topnav-saas" ? "flex-col" : ""} min-h-[360px]`}>
              {/* Sidebar or TopNav */}
              {config.layout === "topnav-saas" ? (
                <div
                  className="flex items-center justify-between border-b px-4 py-2.5 text-xs"
                  style={{ backgroundColor: surface.sidebarBg, borderColor: surface.border }}
                >
                  <span className="font-bold" style={{ color: config.accent_color }}>
                    PreviewStudio
                  </span>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="font-semibold">Overview</span>
                    <span style={{ color: surface.muted }}>Records</span>
                    <span style={{ color: surface.muted }}>Analytics</span>
                  </div>
                </div>
              ) : (
                <div
                  className="w-36 shrink-0 border-r p-3 space-y-2 text-[11px] hidden sm:block"
                  style={{ backgroundColor: surface.sidebarBg, borderColor: surface.border }}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-md"
                      style={{ backgroundColor: config.accent_color, color: primaryTextOnAccent }}
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate">PreviewApp</span>
                  </div>
                  <div className="space-y-1 pt-2">
                    <div
                      className="rounded-lg px-2 py-1 font-medium"
                      style={{ backgroundColor: `${config.accent_color}24`, color: config.accent_color }}
                    >
                      Dashboard
                    </div>
                    <div className="rounded-lg px-2 py-1" style={{ color: surface.muted }}>
                      Users &amp; Roles
                    </div>
                    <div className="rounded-lg px-2 py-1" style={{ color: surface.muted }}>
                      Analytics
                    </div>
                  </div>
                </div>
              )}

              {/* Preview Main Body */}
              <div className="flex-1 p-4 space-y-3.5">
                {/* Interactive Navbar Search, Dropdown + Button States */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      value={previewSearch}
                      onChange={(e) => setPreviewSearch(e.target.value)}
                      placeholder="Filter preview records..."
                      className="rounded-xl border px-2.5 py-1 text-[11px] outline-none"
                      style={{
                        backgroundColor: surface.cardBg,
                        borderColor: previewButtonState === "focus" ? config.highlight_color : surface.border,
                        color: surface.text,
                      }}
                    />
                    <select
                      value={previewSelect}
                      onChange={(e) => setPreviewSelect(e.target.value)}
                      className="rounded-xl border px-2 py-1 text-[10px] outline-none"
                      style={{
                        backgroundColor: surface.cardBg,
                        borderColor: surface.border,
                        color: surface.text,
                      }}
                    >
                      <option value="All Roles">All Roles</option>
                      <option value="Admin">Admin</option>
                      <option value="Member">Member</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onMouseEnter={() => setPreviewButtonState("hover")}
                      onMouseLeave={() => setPreviewButtonState("default")}
                      onFocus={() => setPreviewButtonState("focus")}
                      onMouseDown={() => setPreviewButtonState("active")}
                      onMouseUp={() => setPreviewButtonState("hover")}
                      className={`px-3 py-1.5 font-semibold transition ${btnRadiusClass}`}
                      style={{
                        background: `linear-gradient(135deg, ${config.accent_color}, ${config.secondary_color})`,
                        color: primaryTextOnAccent,
                        outline: previewButtonState === "focus" ? `2px solid ${config.highlight_color}` : undefined,
                        transform: previewButtonState === "active" ? "scale(0.96)" : previewButtonState === "hover" ? "translateY(-1px)" : undefined,
                      }}
                    >
                      Primary Action
                    </button>
                    <button
                      type="button"
                      className={`px-2.5 py-1.5 border font-medium transition ${btnRadiusClass}`}
                      style={{
                        backgroundColor: "transparent",
                        borderColor: previewButtonState === "hover" ? config.accent_color : surface.border,
                        color: surface.text,
                      }}
                    >
                      Secondary
                    </button>
                  </div>
                </div>

                {/* KPI Cards */}
                <div className={`grid gap-2.5 ${config.layout === "bento-grid" ? "grid-cols-3" : "grid-cols-3"}`}>
                  {[
                    { label: "Active Users", value: "1,284", tone: config.accent_color },
                    { label: "Workflows", value: "98.4%", tone: config.secondary_color },
                    { label: "Highlight Metric", value: "+24%", tone: config.highlight_color },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="border p-2.5 transition"
                      style={{
                        backgroundColor: surface.cardBg,
                        borderColor: surface.border,
                        borderRadius: radiusPx,
                        backdropFilter: blurVal > 0 ? `blur(${blurVal}px)` : undefined,
                      }}
                    >
                      <p className="text-[10px]" style={{ color: surface.muted }}>
                        {kpi.label}
                      </p>
                      <p className="mt-1 text-base font-bold" style={{ color: kpi.tone }}>
                        {kpi.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Chart + Sample Table */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div
                    className="border p-3 space-y-2"
                    style={{
                      backgroundColor: surface.cardBg,
                      borderColor: surface.border,
                      borderRadius: radiusPx,
                      backdropFilter: blurVal > 0 ? `blur(${blurVal}px)` : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold flex items-center gap-1">
                        <BarChart3 className="h-3 w-3" style={{ color: config.secondary_color }} />
                        Usage Pulse
                      </span>
                      <span style={{ color: config.highlight_color }}>Live</span>
                    </div>
                    <div className="flex items-end gap-1.5 h-16 pt-1">
                      {[42, 68, 54, 88, 74, 95].map((h, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-t"
                          style={{
                            height: `${h}%`,
                            background: i % 2 === 0 ? config.accent_color : config.secondary_color,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div
                    className="border p-3 space-y-1.5 text-[10px]"
                    style={{
                      backgroundColor: surface.cardBg,
                      borderColor: surface.border,
                      borderRadius: radiusPx,
                      backdropFilter: blurVal > 0 ? `blur(${blurVal}px)` : undefined,
                    }}
                  >
                    <p className="font-semibold">Recent Records</p>
                    {[
                      { name: "Record Alpha", status: "Verified" },
                      { name: "Record Beta", status: "Active" },
                      { name: "Record Gamma", status: "Synced" },
                    ]
                      .filter((r) => !previewSearch.trim() || r.name.toLowerCase().includes(previewSearch.toLowerCase()))
                      .map((r) => (
                        <div key={r.name} className="flex items-center justify-between border-t pt-1" style={{ borderColor: surface.border }}>
                          <span>{r.name}</span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[9px] font-medium"
                            style={{
                              backgroundColor: `${surface.successAccent || config.highlight_color}25`,
                              color: surface.successAccent || config.highlight_color,
                            }}
                          >
                            {r.status}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
