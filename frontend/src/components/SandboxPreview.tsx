"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  FileUp,
  LayoutDashboard,
  Lock,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Trash2,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { getAccessibleTextColor, resolveSurfacePalette } from "@/lib/themes";

interface SandboxPreviewProps {
  projectId: number;
  uiSpec: any;
  sandboxData: Record<string, any[]>;
  onSandboxUpdate: (nextData: Record<string, any[]>) => void;
  standalone?: boolean;
  onRefresh?: () => void;
  versions?: Array<{ id: number; version_number: number }>;
  onSwitchVersion?: (versionNumber: number) => void;
  onDownloadProject?: () => void;
}

export default function SandboxPreview({
  projectId,
  uiSpec,
  sandboxData,
  onSandboxUpdate,
  standalone = false,
  onRefresh,
  versions,
  onSwitchVersion,
  onDownloadProject,
}: SandboxPreviewProps) {
  const pages = useMemo(() => uiSpec?.pages || [], [uiSpec?.pages]);
  const theme = uiSpec?.theme || {};
  const accent = theme.accent_color || "#A100FF";
  const secondary = theme.secondary_color || "#0070AD";
  const highlight = theme.highlight_color || "#00D4FF";
  const glassOpacity = Number(theme.glass_opacity ?? 75);
  const layoutMode = theme.layout || "sidebar-dashboard";
  const cardStyle = theme.card_style || "glassmorphism";
  const buttonStyle = theme.button_style || "rounded-glow";
  const borderRadiusMode = theme.border_radius || "rounded";
  const densityMode = theme.density || "comfortable";
  const fontScale = theme.font_scale || "standard";
  const shadowGlow = theme.shadow_glow || "soft";
  const backgroundEffect = theme.background_effect || "ambient-orbs";
  const animationsEnabled = theme.animations_enabled !== false;
  const stripedTables = Boolean(theme.striped_tables);
  const showRoleSwitcher = theme.show_role_switcher !== false;
  const heroEnabled = theme.hero_enabled !== false;
  const fontFamily =
    theme.font === "Space Grotesk"
      ? "'Space Grotesk', ui-sans-serif, system-ui, sans-serif"
      : theme.font === "JetBrains Mono"
        ? "'JetBrains Mono', ui-monospace, monospace"
        : theme.font === "Georgia"
          ? "Georgia, serif"
          : theme.font === "Poppins"
            ? "'Poppins', ui-sans-serif, system-ui, sans-serif"
            : "Inter, ui-sans-serif, system-ui, sans-serif";

  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [fullscreen, setFullscreen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [localLightOverride, setLocalLightOverride] = useState<boolean | null>(null);
  const [activeRoute, setActiveRoute] = useState<string>(pages[0]?.route || "/dashboard");
  const [activeRole, setActiveRole] = useState<string>(uiSpec?.roles?.[0]?.name || "admin");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<any | null>(null);
  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);

  useEffect(() => {
    setLocalLightOverride(null);
  }, [theme.mode]);

  useEffect(() => {
    if (pages.length > 0 && !pages.some((p: any) => p.route === activeRoute)) {
      setActiveRoute(pages[0].route);
    }
  }, [pages, activeRoute]);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("demo@example.com");
  const [authPassword, setAuthPassword] = useState("Password123!");
  const [authSession, setAuthSession] = useState<any>(null);

  const palette = resolveSurfacePalette(theme.mode, localLightOverride);
  const contrastBtnText = getAccessibleTextColor(accent);
  const blurPx = cardStyle === "glassmorphism" ? Math.round((glassOpacity / 100) * 18) : 0;

  const actionEndpoint = standalone
    ? `/api/published/${projectId}/action`
    : `/api/projects/${projectId}/preview`;

  const activePage = useMemo(
    () => pages.find((p: any) => p.route === activeRoute) || pages[0],
    [pages, activeRoute]
  );

  function showToast(msg: string, error = false) {
    setToast({ msg, error });
    setTimeout(() => setToast(null), 3200);
  }

  const buttonRadiusClass =
    buttonStyle === "soft-pill"
      ? "rounded-full"
      : buttonStyle === "sharp-tech"
        ? "rounded-md"
        : "rounded-xl";

  const cardRadiusPx =
    borderRadiusMode === "sharp" ? "6px" : borderRadiusMode === "pill" ? "24px" : "16px";

  const densityPadding =
    densityMode === "compact" ? "12px" : densityMode === "spacious" ? "26px" : "20px";

  const scaleFontPx =
    fontScale === "compact" ? "13px" : fontScale === "large" ? "16px" : "14px";

  const cardSurfaceStyle: React.CSSProperties = {
    backgroundColor: cardStyle === "solid" ? (palette.isLight ? "#ffffff" : "#0f172a") : palette.cardBg,
    borderColor: palette.border,
    borderRadius: cardRadiusPx,
    backdropFilter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
    ['--highlight-color' as any]: highlight,
    ['--accent-contrast' as any]: contrastBtnText,
    boxShadow:
      shadowGlow === "none" || cardStyle === "minimal-border"
        ? "none"
        : shadowGlow === "neon-glow" || cardStyle === "neumorphic-glow"
          ? `0 0 30px ${accent}33, 0 12px 28px rgba(0,0,0,0.32)`
          : "0 8px 24px rgba(0,0,0,0.18)",
  };

  async function handleSaveRecord(e: React.FormEvent, entity: string, fields: any[]) {
    e.preventDefault();
    const payload: Record<string, any> = {};
    for (const f of fields) {
      let val = formValues[f.name];
      if (val === undefined || val === "") {
        val = f.default ?? (f.type === "integer" || f.type === "float" ? 1 : `Sample ${f.name}`);
      }
      if (f.type === "integer") val = parseInt(val, 10) || 0;
      if (f.type === "float") val = parseFloat(val) || 0;
      if (f.type === "boolean") val = Boolean(val);
      payload[f.name] = val;
    }

    try {
      if (editingRecord) {
        const res = await apiFetch<{ items: any[] }>(actionEndpoint, {
          method: "POST",
          body: JSON.stringify({
            action_type: "update",
            entity,
            record_id: editingRecord.id,
            payload,
          }),
        });
        onSandboxUpdate({ ...sandboxData, [entity]: res.items });
        showToast(`Updated ${entity} record #${editingRecord.id}`);
      } else {
        const res = await apiFetch<{ items: any[] }>(actionEndpoint, {
          method: "POST",
          body: JSON.stringify({ action_type: "create", entity, payload }),
        });
        onSandboxUpdate({ ...sandboxData, [entity]: res.items });
        showToast(`Created new ${entity} record`);
      }
      setFormValues({});
      setEditingRecord(null);
      setShowModal(false);
    } catch (err: any) {
      showToast(err.message || "Failed to save record", true);
    }
  }

  async function handleDeleteRecord(entity: string, recordId: any) {
    try {
      const res = await apiFetch<{ items: any[] }>(actionEndpoint, {
        method: "POST",
        body: JSON.stringify({ action_type: "delete", entity, record_id: recordId }),
      });
      onSandboxUpdate({ ...sandboxData, [entity]: res.items });
      showToast(`Deleted record #${recordId}`);
    } catch (err: any) {
      showToast(err.message || "Failed to delete record", true);
    }
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ session: any }>(actionEndpoint, {
        method: "POST",
        body: JSON.stringify({
          action_type: authMode,
          payload: { name: authName, email: authEmail, password: authPassword, role: activeRole },
        }),
      });
      setAuthSession(res.session);
      showToast(`${authMode === "register" ? "Registered" : "Signed in"} as ${res.session.email}`);
    } catch (err: any) {
      showToast(err.message || "Authentication failed", true);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await apiFetch<{ uploads: any[] }>(actionEndpoint, {
        method: "POST",
        body: JSON.stringify({
          action_type: "upload",
          payload: { filename: file.name, size: `${Math.max(1, Math.round(file.size / 1024))} KB` },
        }),
      });
      onSandboxUpdate({ ...sandboxData, _uploads: res.uploads });
      showToast(`Uploaded ${file.name}`);
    } catch (err: any) {
      showToast(err.message || "File upload failed", true);
    }
  }

  function exportTableCsv(entity: string, columns: string[], rows: any[]) {
    const headers = ["id", ...columns];
    const csvRows = [
      headers.join(","),
      ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? "")).join(",")),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${entity}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${entity}.csv`);
  }

  const viewportClass = standalone
    ? "w-full min-h-screen"
    : viewport === "mobile"
      ? "max-w-[390px] mx-auto"
      : viewport === "tablet"
        ? "max-w-[768px] mx-auto"
        : "w-full";

  const isTopNav = layoutMode === "topnav-saas";
  const isBento = layoutMode === "bento-grid";

  return (
    <div
      className={
        standalone
          ? ""
          : fullscreen
            ? "fixed inset-0 z-50 bg-[#06080f] p-4 overflow-y-auto space-y-3"
            : "space-y-3"
      }
    >
      {/* Studio Viewport Toolbar (Hidden in Standalone Published Website) */}
      {!standalone && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#05070d] px-3 py-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setViewport("desktop")}
              className={`rounded-lg p-1.5 text-xs ${viewport === "desktop" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"}`}
              title="Desktop View"
            >
              <Monitor className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewport("tablet")}
              className={`rounded-lg p-1.5 text-xs ${viewport === "tablet" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"}`}
              title="Tablet View"
            >
              <Tablet className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewport("mobile")}
              className={`rounded-lg p-1.5 text-xs ${viewport === "mobile" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"}`}
              title="Mobile View"
            >
              <Smartphone className="h-4 w-4" />
            </button>
            <button
              onClick={() => setFullscreen((f) => !f)}
              className={`rounded-lg p-1.5 text-xs ${fullscreen ? "bg-cyan-600 text-white" : "text-slate-400 hover:text-white"}`}
              title={fullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}
            >
              {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            {onRefresh && (
              <button
                onClick={onRefresh}
                className="rounded-lg p-1.5 text-xs text-slate-400 hover:text-white"
                title="Refresh Preview"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
            <span className="ml-2 text-xs font-mono text-slate-400 truncate max-w-[180px]">
              preview://{uiSpec?.app_name?.toLowerCase().replace(/\s+/g, "-") || "app"}
              {activeRoute}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {versions && versions.length > 0 && onSwitchVersion && (
              <select
                value={versions[0]?.version_number || 1}
                onChange={(e) => {
                  const targetV = Number(e.target.value);
                  if (targetV !== versions[0]?.version_number) {
                    onSwitchVersion(targetV);
                  }
                }}
                title="Switch Project Version"
                className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] text-cyan-300"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.version_number}>
                    v{v.version_number}
                  </option>
                ))}
              </select>
            )}
            {onDownloadProject && (
              <button
                onClick={onDownloadProject}
                title="Download Full-Stack ZIP"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
            <UserCheck className="h-3.5 w-3.5 text-cyan-400" />
            <span className="text-slate-400">Role:</span>
            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white"
            >
              {(uiSpec?.roles || [{ name: "admin", label: "Admin" }]).map((r: any) => (
                <option key={r.name} value={r.name}>
                  {r.label || r.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Animated Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className={
              standalone
                ? `fixed top-5 right-5 z-50 flex items-center gap-2 rounded-xl border ${
                    toast.error
                      ? "border-red-500/40 bg-slate-950/95 text-red-200"
                      : "border-emerald-500/40 bg-slate-950/90 text-emerald-200"
                  } backdrop-blur-md px-4 py-2.5 text-xs font-medium shadow-2xl`
                : `flex items-center gap-2 rounded-xl border ${
                    toast.error
                      ? "border-red-500/40 bg-red-500/15 text-red-200"
                      : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                  } px-3 py-2 text-xs`
            }
          >
            <CheckCircle2 className={`h-4 w-4 ${toast.error ? "text-red-400" : "text-emerald-400"}`} />
            <span>{toast.msg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Generated / Published Application Frame */}
      <div
        className={`${viewportClass} relative overflow-hidden transition-all ${
          standalone ? "" : "min-h-[540px] rounded-2xl border shadow-2xl"
        }`}
        style={{
          backgroundColor: palette.bg,
          color: palette.text,
          borderColor: standalone ? undefined : palette.border,
          fontFamily,
          fontSize: scaleFontPx,
        }}
      >
        {/* Background Effect */}
        {backgroundEffect === "ambient-orbs" && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute -top-32 -left-24 h-80 w-80 rounded-full blur-[110px]"
              style={{ backgroundColor: palette.orbA }}
            />
            <div
              className="absolute -bottom-32 -right-24 h-80 w-80 rounded-full blur-[110px]"
              style={{ backgroundColor: palette.orbB }}
            />
          </div>
        )}
        {backgroundEffect === "tech-grid" && (
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage: `linear-gradient(to right, ${accent}22 1px, transparent 1px), linear-gradient(to bottom, ${accent}22 1px, transparent 1px)`,
              backgroundSize: "32px 32px",
            }}
          />
        )}

        <div className={`relative z-10 flex ${isTopNav || viewport === "mobile" ? "flex-col" : ""} ${standalone ? "min-h-screen" : "min-h-[540px]"}`}>
          {/* TOPNAV SAAS HEADER OR SIDEBAR */}
          {isTopNav || viewport === "mobile" ? (
            <header
              className="border-b px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-xl"
              style={{ backgroundColor: palette.sidebarBg, borderColor: palette.border }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-white shadow"
                  style={{ background: `linear-gradient(135deg, ${accent}, ${secondary})` }}
                >
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <span className="font-bold text-sm">{uiSpec?.app_name || "Generated App"}</span>
                  <span className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ backgroundColor: `${accent}22`, color: accent }}>
                    {activeRole}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {viewport === "mobile" && (
                  <button
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                    className="rounded-lg p-1.5 border"
                    style={{ borderColor: palette.border }}
                  >
                    <Menu className="h-4 w-4" />
                  </button>
                )}
                {theme.dark_mode_toggle !== false && (
                  <button
                    onClick={() => setLocalLightOverride(!palette.isLight)}
                    className="rounded-lg border p-1.5 transition hover:opacity-80"
                    style={{ borderColor: palette.border }}
                    title="Toggle Light / Dark Mode"
                  >
                    {palette.isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                  </button>
                )}
                {standalone && showRoleSwitcher && (
                  <select
                    value={activeRole}
                    onChange={(e) => setActiveRole(e.target.value)}
                    className="rounded-lg border px-2.5 py-1 text-xs"
                    style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                  >
                    {(uiSpec?.roles || [{ name: "user", label: "User" }]).map((r: any) => (
                      <option key={r.name} value={r.name}>
                        View as: {r.label || r.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {(viewport !== "mobile" || mobileMenuOpen) && (
                <nav className="flex w-full md:w-auto flex-wrap items-center gap-1.5 pt-1 md:pt-0">
                  {pages.map((p: any) => (
                    <button
                      key={p.id || p.route}
                      onClick={() => {
                        setActiveRoute(p.route);
                        setShowModal(false);
                        setMobileMenuOpen(false);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium transition ${buttonRadiusClass}`}
                      style={
                        activeRoute === p.route
                          ? { background: `linear-gradient(135deg, ${accent}, ${secondary})`, color: "#ffffff" }
                          : { color: palette.muted }
                      }
                    >
                      {p.name}
                    </button>
                  ))}
                </nav>
              )}
            </header>
          ) : (
            <aside
              className={`${sidebarCollapsed ? "w-16" : "w-60"} border-r p-4 shrink-0 flex flex-col justify-between backdrop-blur-xl transition-all duration-200`}
              style={{ backgroundColor: palette.sidebarBg, borderColor: palette.border }}
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-bold text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow"
                      style={{ background: `linear-gradient(135deg, ${accent}, ${secondary})` }}
                    >
                      <LayoutDashboard className="h-4 w-4" />
                    </div>
                    {!sidebarCollapsed && <span className="truncate">{uiSpec?.app_name || "Generated App"}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSidebarCollapsed((c) => !c)}
                    title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                    className="rounded p-1 text-xs hover:bg-white/5"
                    style={{ color: palette.muted }}
                  >
                    <Menu className="h-3.5 w-3.5" />
                  </button>
                </div>
                {!sidebarCollapsed && (
                  <p className="mt-2 text-[10px] uppercase tracking-wider" style={{ color: palette.muted }}>
                    Active Role: <strong style={{ color: accent }}>{activeRole}</strong>
                  </p>
                )}

                <nav className="mt-5 space-y-1">
                  {pages.map((p: any) => (
                    <button
                      key={p.id || p.route}
                      onClick={() => {
                        setActiveRoute(p.route);
                        setShowModal(false);
                      }}
                      title={p.name}
                      className={`w-full text-left px-3 py-2 text-xs transition flex items-center justify-between ${buttonRadiusClass}`}
                      style={
                        activeRoute === p.route
                          ? {
                              backgroundColor: `${accent}26`,
                              borderLeft: `3px solid ${accent}`,
                              color: palette.text,
                              fontWeight: 600,
                            }
                          : { color: palette.muted }
                      }
                    >
                      <span className="truncate">{sidebarCollapsed ? p.name.slice(0, 2) : p.name}</span>
                    </button>
                  ))}
                </nav>
              </div>

              <div className="space-y-2 pt-4 border-t" style={{ borderColor: palette.border }}>
                {standalone && showRoleSwitcher && !sidebarCollapsed && (
                  <select
                    value={activeRole}
                    onChange={(e) => setActiveRole(e.target.value)}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                    style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                  >
                    {(uiSpec?.roles || [{ name: "user", label: "User" }]).map((r: any) => (
                      <option key={r.name} value={r.name}>
                        Role: {r.label || r.name}
                      </option>
                    ))}
                  </select>
                )}
                {theme.dark_mode_toggle !== false && (
                  <button
                    onClick={() => setLocalLightOverride(!palette.isLight)}
                    title={palette.isLight ? "Dark Mode" : "Light Mode"}
                    className="w-full flex items-center justify-center gap-2 rounded-lg border py-1.5 text-xs transition hover:opacity-80"
                    style={{ borderColor: palette.border, color: palette.muted }}
                  >
                    {palette.isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                    {!sidebarCollapsed && <span>{palette.isLight ? "Dark Mode" : "Light Mode"}</span>}
                  </button>
                )}
              </div>
            </aside>
          )}

          {/* MAIN APP CONTENT AREA */}
          <main
            className="flex-1 overflow-x-auto flex flex-col justify-between"
            style={{ padding: densityPadding }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeRoute}
                initial={animationsEnabled ? { opacity: 0, y: 8 } : false}
                animate={{ opacity: 1, y: 0 }}
                exit={animationsEnabled ? { opacity: 0, y: -6 } : undefined}
                transition={{ duration: animationsEnabled ? 0.2 : 0 }}
                className="space-y-6"
              >
                {!activePage ? (
                  <p className="text-sm" style={{ color: palette.muted }}>No pages generated yet.</p>
                ) : activePage.type === "dashboard" ? (
                  <div className="space-y-6">
                    {/* Optional Hero Welcome Banner */}
                    {heroEnabled && (
                      <div
                        className="rounded-2xl border p-5 sm:p-6 relative overflow-hidden"
                        style={{
                          ...cardSurfaceStyle,
                          background: `linear-gradient(135deg, ${accent}24 0%, ${secondary}18 100%)`,
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="max-w-xl">
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                              style={{ backgroundColor: `${accent}30`, color: palette.isLight ? accent : "#ffffff" }}
                            >
                              <Activity className="h-3 w-3" /> Live Workspace
                            </span>
                            <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
                              {uiSpec?.hero_title || uiSpec?.app_name || activePage.name}
                            </h1>
                            <p className="mt-1 text-xs leading-relaxed" style={{ color: palette.muted }}>
                              {uiSpec?.tagline || activePage.description}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {(activePage.quick_actions || []).map((qa: any) => (
                              <button
                                key={qa.target_route}
                                onClick={() => setActiveRoute(qa.target_route)}
                                className={`px-4 py-2 text-xs font-semibold text-white shadow-lg transition hover:brightness-110 ${buttonRadiusClass}`}
                                style={{ background: `linear-gradient(135deg, ${accent}, ${secondary})` }}
                              >
                                {qa.label} →
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* AI-Added Custom Website Sections / Banners */}
                    {Array.isArray(uiSpec?.custom_sections) && uiSpec.custom_sections.length > 0 && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {uiSpec.custom_sections.map((sec: any, idx: number) => (
                          <div
                            key={idx}
                            className="rounded-2xl border p-4 flex items-start justify-between gap-3"
                            style={{ ...cardSurfaceStyle, borderColor: `${accent}55` }}
                          >
                            <div>
                              <span
                                className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
                                style={{ backgroundColor: `${accent}25`, color: secondary }}
                              >
                                {sec.badge || "Highlight"}
                              </span>
                              <p className="mt-1.5 text-sm font-bold">{sec.title || "Custom Section"}</p>
                              <p className="mt-1 text-xs leading-relaxed" style={{ color: palette.muted }}>
                                {sec.content}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* KPI Stat Cards */}
                    <div className={`grid gap-4 ${isBento ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"}`}>
                      {(activePage.kpis || []).map((kpi: any, idx: number) => {
                        const count = kpi.entity ? (sandboxData[kpi.entity]?.length ?? 0) : kpi.value;
                        return (
                          <div
                            key={idx}
                            className={`rounded-2xl border p-4 transition hover:scale-[1.01] ${
                              isBento && idx === 0 ? "sm:col-span-2" : ""
                            }`}
                            style={cardSurfaceStyle}
                          >
                            <div className="flex items-center justify-between">
                              <p className="text-xs font-medium" style={{ color: palette.muted }}>{kpi.label}</p>
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                                <TrendingUp className="h-3 w-3" /> Live
                              </span>
                            </div>
                            <p className="mt-2 text-3xl font-extrabold" style={{ color: kpi.color || secondary }}>
                              {count}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Analytics & Quick Features Bento */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                      <div className="lg:col-span-7 rounded-2xl border p-5" style={cardSurfaceStyle}>
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <BarChart3 className="h-4 w-4" style={{ color: accent }} />
                            <span>{activePage.chart?.title || "Real-Time Data Distribution"}</span>
                          </div>
                        </div>
                        <div className="space-y-3">
                          {(activePage.chart?.series || []).map((s: any) => {
                            const cnt = sandboxData[s.entity]?.length ?? 0;
                            const pct = Math.min(100, Math.max(12, cnt * 18));
                            return (
                              <div key={s.entity} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="font-medium">{s.label}</span>
                                  <span style={{ color: palette.muted }}>{cnt} record(s)</span>
                                </div>
                                <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: `${accent}18` }}>
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${pct}%` }}
                                    transition={{ duration: 0.5 }}
                                    className="h-full rounded-full"
                                    style={{ background: `linear-gradient(90deg, ${accent}, ${secondary})` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="lg:col-span-5 rounded-2xl border p-5 space-y-3" style={cardSurfaceStyle}>
                        <p className="text-xs font-bold">Enabled Capabilities</p>
                        <div className="space-y-2">
                          {(uiSpec?.features || []).slice(0, 5).map((feat: string, i: number) => (
                            <div key={i} className="flex items-start gap-2 text-xs" style={{ color: palette.muted }}>
                              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" style={{ color: secondary }} />
                              <span>{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : activePage.type === "crud_table" ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-bold">{activePage.name}</h2>
                        <p className="text-xs" style={{ color: palette.muted }}>
                          Manage {activePage.entity} records • Search, create, edit, or export CSV
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5" style={{ color: palette.muted }} />
                          <input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search records..."
                            className="rounded-xl border py-1.5 pl-8 pr-3 text-xs focus:outline-none"
                            style={{ backgroundColor: palette.sidebarBg, borderColor: palette.border, color: palette.text }}
                          />
                        </div>
                        <button
                          onClick={() =>
                            exportTableCsv(
                              activePage.entity,
                              activePage.columns || [],
                              sandboxData[activePage.entity] || []
                            )
                          }
                          className={`inline-flex items-center gap-1 border px-3 py-1.5 text-xs font-medium ${buttonRadiusClass}`}
                          style={{ borderColor: palette.border, color: palette.text }}
                        >
                          <Download className="h-3.5 w-3.5" /> CSV
                        </button>
                        <button
                          onClick={() => {
                            setEditingRecord(null);
                            setFormValues({});
                            setShowModal(true);
                          }}
                          className={`inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white shadow ${buttonRadiusClass}`}
                          style={{ background: `linear-gradient(135deg, ${accent}, ${secondary})` }}
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Record
                        </button>
                      </div>
                    </div>

                    {/* Data Table */}
                    <div className="overflow-x-auto rounded-2xl border" style={cardSurfaceStyle}>
                      <table className="w-full text-left text-xs">
                        <thead className="border-b" style={{ borderColor: palette.border, color: palette.muted }}>
                          <tr>
                            <th className="px-4 py-3">ID</th>
                            {(activePage.columns || []).slice(0, 5).map((col: string) => (
                              <th key={col} className="px-4 py-3 capitalize">{col.replace(/_/g, " ")}</th>
                            ))}
                            <th className="px-4 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(sandboxData[activePage.entity] || [])
                            .filter((row) =>
                              !searchTerm.trim()
                                ? true
                                : JSON.stringify(row).toLowerCase().includes(searchTerm.toLowerCase())
                            )
                            .map((row, idx) => (
                              <tr
                                key={row.id ?? idx}
                                className="border-b last:border-b-0 transition hover:bg-white/[0.03]"
                                style={{
                                  borderColor: palette.border,
                                  backgroundColor:
                                    stripedTables && idx % 2 === 1
                                      ? palette.isLight
                                        ? "rgba(15,23,42,0.03)"
                                        : "rgba(255,255,255,0.025)"
                                      : undefined,
                                }}
                              >
                                <td className="px-4 py-3 font-mono text-[11px]" style={{ color: palette.muted }}>#{row.id}</td>
                                {(activePage.columns || []).slice(0, 5).map((col: string) => (
                                  <td key={col} className="px-4 py-3">
                                    {String(row[col] ?? "-")}
                                  </td>
                                ))}
                                <td className="px-4 py-3 text-right space-x-2">
                                  <button
                                    onClick={() => {
                                      setEditingRecord(row);
                                      setFormValues(row);
                                      setShowModal(true);
                                    }}
                                    className="inline-flex items-center gap-1 hover:opacity-80"
                                    style={{ color: secondary }}
                                    title="Edit"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteRecord(activePage.entity, row.id)}
                                    className="inline-flex items-center gap-1 text-red-400 hover:text-red-300"
                                    title="Delete"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          {(sandboxData[activePage.entity] || []).length === 0 && (
                            <tr>
                              <td colSpan={7} className="px-4 py-10 text-center" style={{ color: palette.muted }}>
                                No records yet. Click &ldquo;Add Record&rdquo; to create your first entry.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Create / Edit Modal Drawer */}
                    {showModal && (
                      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                        <form
                          onSubmit={(e) => handleSaveRecord(e, activePage.entity, activePage.form_fields || [])}
                          className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl"
                          style={{ backgroundColor: palette.isLight ? "#ffffff" : "#0b1120", borderColor: palette.border, color: palette.text }}
                        >
                          <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold">
                              {editingRecord ? `Edit ${activePage.entity} #${editingRecord.id}` : `New ${activePage.entity} Record`}
                            </h3>
                            <button type="button" onClick={() => setShowModal(false)} style={{ color: palette.muted }}>
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {(activePage.form_fields || []).map((f: any) => (
                              <div key={f.name}>
                                <label className="block text-[11px] mb-1 capitalize" style={{ color: palette.muted }}>
                                  {f.name.replace(/_/g, " ")} {f.required ? "*" : ""}
                                </label>
                                <input
                                  type={f.type === "integer" || f.type === "float" ? "number" : f.type === "date" ? "date" : "text"}
                                  required={Boolean(f.required)}
                                  value={formValues[f.name] ?? ""}
                                  onChange={(e) => setFormValues({ ...formValues, [f.name]: e.target.value })}
                                  placeholder={String(f.default ?? `Enter ${f.name}`)}
                                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                                  style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                                />
                              </div>
                            ))}
                          </div>
                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => setShowModal(false)}
                              className={`border px-4 py-2 text-xs ${buttonRadiusClass}`}
                              style={{ borderColor: palette.border }}
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className={`px-5 py-2 text-xs font-semibold text-white ${buttonRadiusClass}`}
                              style={{ background: `linear-gradient(135deg, ${accent}, ${secondary})` }}
                            >
                              {editingRecord ? "Save Changes" : "Create Record"}
                            </button>
                          </div>
                        </form>
                      </div>
                    )}
                  </div>
                ) : activePage.type === "file_upload" ? (
                  <div className="space-y-4">
                    <h2 className="text-xl font-bold">{activePage.name}</h2>
                    <label
                      className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 cursor-pointer transition hover:opacity-90"
                      style={{ borderColor: accent, backgroundColor: `${accent}10` }}
                    >
                      <FileUp className="h-9 w-9" style={{ color: secondary }} />
                      <span className="mt-2 text-sm font-semibold">Click to upload a document or resume</span>
                      <span className="mt-1 text-xs" style={{ color: palette.muted }}>
                        Supports PDF, DOCX, PNG, JPG • Stored in project sandbox
                      </span>
                      <input type="file" onChange={handleFileUpload} className="hidden" />
                    </label>
                    <div className="space-y-2">
                      {(sandboxData._uploads || []).map((u: any) => (
                        <div key={u.id} className="flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs" style={cardSurfaceStyle}>
                          <span className="font-medium">{u.filename}</span>
                          <span style={{ color: palette.muted }}>{u.size} • {u.uploaded_at}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : activePage.type === "auth" ? (
                  <form onSubmit={handleAuthSubmit} className="mx-auto max-w-sm rounded-2xl border p-7 space-y-4 mt-4" style={cardSurfaceStyle}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold" style={{ color: secondary }}>
                        <Lock className="h-4 w-4" />
                        <span>{uiSpec?.app_name} Account</span>
                      </div>
                      <div className="flex gap-1 text-[11px]">
                        <button type="button" onClick={() => setAuthMode("login")} className={authMode === "login" ? "underline font-bold" : ""}>
                          Sign In
                        </button>
                        <span>/</span>
                        <button type="button" onClick={() => setAuthMode("register")} className={authMode === "register" ? "underline font-bold" : ""}>
                          Register
                        </button>
                      </div>
                    </div>
                    {authMode === "register" && (
                      <input
                        required
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Full Name"
                        className="w-full rounded-xl border px-3 py-2.5 text-xs"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                    )}
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="Email"
                      className="w-full rounded-xl border px-3 py-2.5 text-xs"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                    />
                    <input
                      type="password"
                      required
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full rounded-xl border px-3 py-2.5 text-xs"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                    />
                    <button
                      type="submit"
                      className={`w-full py-2.5 text-xs font-semibold text-white ${buttonRadiusClass}`}
                      style={{ background: `linear-gradient(135deg, ${accent}, ${secondary})` }}
                    >
                      {authMode === "register" ? "Create Account" : "Sign In"}
                    </button>
                    {authSession && (
                      <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-[11px] text-emerald-300">
                        Active Session: {authSession.email} ({authSession.role})
                      </div>
                    )}
                  </form>
                ) : (
                  <div className="rounded-2xl border p-6 space-y-3" style={cardSurfaceStyle}>
                    <h2 className="text-xl font-bold">{activePage.name}</h2>
                    <p className="text-xs" style={{ color: palette.muted }}>{activePage.description}</p>
                    <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                      <div className="rounded-xl border p-3" style={{ borderColor: palette.border }}>
                        <p style={{ color: palette.muted }}>Theme Preset</p>
                        <p className="font-semibold mt-1">{theme.mode || "aurora-glass"}</p>
                      </div>
                      <div className="rounded-xl border p-3" style={{ borderColor: palette.border }}>
                        <p style={{ color: palette.muted }}>Layout Architecture</p>
                        <p className="font-semibold mt-1">{layoutMode}</p>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Published App Footer */}
            <footer className="mt-8 pt-4 border-t flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ borderColor: palette.border, color: palette.muted }}>
              <span>{uiSpec?.footer_text || `${uiSpec?.app_name} • Powered by Idea2App`}</span>
              <span>Theme: {theme.mode || "aurora-glass"} • Layout: {layoutMode}</span>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}
