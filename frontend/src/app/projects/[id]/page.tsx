"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  GitBranch,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Users,
  Wand2,
  Wrench,
  XCircle,
  Zap,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import SandboxPreview from "@/components/SandboxPreview";
import WorkflowGraph, { WorkflowSpec } from "@/components/WorkflowGraph";
import ERDiagram from "@/components/ERDiagram";
import ApplicationBlueprintGraph from "@/components/ApplicationBlueprintGraph";
import LiveTerminalPanel from "@/components/LiveTerminalPanel";
import QualityReportPanel from "@/components/QualityReportPanel";
import { apiFetch, downloadProjectZip } from "@/lib/api";
import {
  NAMED_COLOR_SWATCHES,
  THEME_PRESETS,
  generateComplementaryColors,
  getAccessibleTextColor,
  getContrastRatio,
} from "@/lib/themes";
import { useAuthStore } from "@/store/useAuthStore";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

type StudioTab =
  | "preview"
  | "blueprint"
  | "agents"
  | "twin"
  | "quality"
  | "terminal"
  | "workflow"
  | "database"
  | "apis"
  | "code"
  | "tests"
  | "deploy";

export default function ProjectStudioPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = Number(params.id);
  const { user, initialized, hydrate } = useAuthStore();

  const [project, setProject] = useState<any>(null);
  const [intelligence, setIntelligence] = useState<any>(null);
  const [chatHistory, setChatHistory] = useState<any[]>([]);
  const [integrationsCatalog, setIntegrationsCatalog] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<StudioTab>("preview");
  const [rightTab, setRightTab] = useState<"assistant" | "design">("assistant");

  // Code explorer
  const [selectedArtifactName, setSelectedArtifactName] = useState<string>("");

  // AI Chat & Floating Prompt
  const [chatInput, setChatInput] = useState("");
  const [floatingPrompt, setFloatingPrompt] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<{ message: string; plan: any } | null>(null);

  // API Tester
  const [selectedEndpoint, setSelectedEndpoint] = useState<any>(null);
  const [apiTestResponse, setApiTestResponse] = useState<string>("");

  // Integrations form
  const [integProvider, setIntegProvider] = useState("email");
  const [integName, setIntegName] = useState("");
  const [integSecret, setIntegSecret] = useState("");
  const [integConfigVal, setIntegConfigVal] = useState("");

  // Testing & Self-Healing
  const [testingBusy, setTestingBusy] = useState(false);
  const [debugDiagnostics, setDebugDiagnostics] = useState<any>(null);
  const [selfHealReport, setSelfHealReport] = useState<any>(null);
  const [securityAudit, setSecurityAudit] = useState<any>(null);

  // Version Control Comparison
  const [compareV1, setCompareV1] = useState<number>(1);
  const [compareV2, setCompareV2] = useState<number>(1);
  const [versionDiff, setVersionDiff] = useState<any>(null);

  // Deployment
  const [deployProvider, setDeployProvider] = useState("idea2app-sandbox");
  const [deployEnvText, setDeployEnvText] = useState('{"APP_ENV": "production"}');
  const [deployBusy, setDeployBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);

  // Multimodal, Multi-Agent, Quality & Digital Twin
  const [multimodalOverview, setMultimodalOverview] = useState<any>(null);
  const [simulations, setSimulations] = useState<any[]>([]);
  const [qualityReport, setQualityReport] = useState<any>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [simScenario, setSimScenario] = useState(
    "Test whether an admin can create a record, verify workflows, and generate a report."
  );
  const [simUsersCount, setSimUsersCount] = useState(25);
  const [simBusy, setSimBusy] = useState(false);
  const [agentBusy, setAgentBusy] = useState(false);
  const [regenSectionBusy, setRegenSectionBusy] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Design & Component Props local fields (synced from project/uiSpec)
  const [propAppName, setPropAppName] = useState("");
  const [propHeroTitle, setPropHeroTitle] = useState("");
  const [propTagline, setPropTagline] = useState("");
  const [propFooterText, setPropFooterText] = useState("");
  const [designSaving, setDesignSaving] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab") as StudioTab | null;
      if (
        tabParam &&
        ["preview", "blueprint", "agents", "twin", "quality", "terminal", "workflow", "database", "apis", "code", "tests", "deploy"].includes(tabParam)
      ) {
        setActiveTab(tabParam);
      }
    }
  }, []);

  useEffect(() => {
    if (!initialized) hydrate();
  }, [initialized, hydrate]);

  useEffect(() => {
    if (initialized && !user) router.push("/login");
  }, [initialized, user, router]);

  const loadAll = useCallback(async () => {
    if (!user || !projectId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [proj, intel, chats, catalog, secAudit, mmData, simList, qualData] = await Promise.all([
        apiFetch<any>(`/api/projects/${projectId}`),
        apiFetch<any>(`/api/projects/${projectId}/intelligence`).catch(() => null),
        apiFetch<any[]>(`/api/projects/${projectId}/chat-history`).catch(() => []),
        apiFetch<any>("/api/integrations/catalog").catch(() => ({})),
        apiFetch<any>(`/api/projects/${projectId}/security-audit`).catch(() => null),
        apiFetch<any>(`/api/projects/${projectId}/multimodal`).catch(() => null),
        apiFetch<any[]>(`/api/projects/${projectId}/simulations`).catch(() => []),
        apiFetch<any>(`/api/projects/${projectId}/quality`).catch(() => null),
      ]);
      setProject(proj);
      setIntelligence(intel);
      setChatHistory(chats);
      setIntegrationsCatalog(catalog);
      setSecurityAudit(secAudit);
      setMultimodalOverview(mmData);
      setSimulations(simList || []);
      setQualityReport(qualData);
      if (proj.versions?.length >= 2) {
        setCompareV2(proj.versions[0].version_number);
        setCompareV1(proj.versions[1].version_number);
      } else if (proj.versions?.length === 1) {
        setCompareV1(proj.versions[0].version_number);
        setCompareV2(proj.versions[0].version_number);
      }
      if (proj.artifacts?.length) {
        const firstCode = proj.artifacts.find((a: any) => a.artifact_type !== "frontend_spec") || proj.artifacts[0];
        setSelectedArtifactName((prev) => prev || firstCode.artifact_name);
      }
      if (proj.endpoints?.length) {
        setSelectedEndpoint((prev: any) => prev || proj.endpoints[0]);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to load project studio.");
    } finally {
      setLoading(false);
    }
  }, [user, projectId]);

  useEffect(() => {
    if (user) loadAll();
  }, [user, loadAll]);

  function flashNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  }

  const uiSpec = useMemo(() => {
    const art = project?.artifacts?.find((a: any) => a.artifact_name === "ui_spec.json");
    if (!art) return null;
    try {
      return JSON.parse(art.artifact_content);
    } catch {
      return null;
    }
  }, [project]);

  const activeDesign = useMemo(() => {
    const t = uiSpec?.theme || {};
    const dp = project?.design_preferences || {};
    return {
      theme: dp.theme ?? t.mode ?? "accenture-corporate-blue",
      layout: dp.layout ?? t.layout ?? "sidebar-dashboard",
      accent_color: dp.accent_color ?? t.accent_color ?? "#A100FF",
      secondary_color: dp.secondary_color ?? t.secondary_color ?? "#0070AD",
      highlight_color: dp.highlight_color ?? t.highlight_color ?? "#00D4FF",
      glass_opacity: dp.glass_opacity ?? t.glass_opacity ?? 75,
      card_style: dp.card_style ?? t.card_style ?? "glassmorphism",
      font: dp.font ?? t.font ?? "Inter",
      font_scale: dp.font_scale ?? t.font_scale ?? "standard",
      button_style: dp.button_style ?? t.button_style ?? "rounded-glow",
      border_radius: dp.border_radius ?? t.border_radius ?? "rounded",
      density: dp.density ?? t.density ?? "comfortable",
      shadow_glow: dp.shadow_glow ?? t.shadow_glow ?? "soft",
      background_effect: dp.background_effect ?? t.background_effect ?? "ambient-orbs",
      animations_enabled: dp.animations_enabled ?? t.animations_enabled ?? true,
      striped_tables: dp.striped_tables ?? t.striped_tables ?? false,
      hero_enabled: dp.hero_enabled ?? t.hero_enabled ?? true,
      dark_mode_toggle: dp.dark_mode_toggle ?? t.dark_mode_toggle ?? true,
      show_role_switcher: dp.show_role_switcher ?? t.show_role_switcher ?? true,
      footer_text: dp.footer_text ?? uiSpec?.footer_text ?? "",
    };
  }, [project, uiSpec]);

  useEffect(() => {
    if (project) {
      setPropAppName(uiSpec?.app_name || project.project_name || "");
      setPropHeroTitle(uiSpec?.hero_title || uiSpec?.app_name || project.project_name || "");
      setPropTagline(uiSpec?.tagline ?? project.description ?? "");
      setPropFooterText(activeDesign.footer_text || "");
    }
  }, [project, uiSpec, activeDesign.footer_text]);

  const selectedArtifact = useMemo(
    () => project?.artifacts?.find((a: any) => a.artifact_name === selectedArtifactName),
    [project, selectedArtifactName]
  );

  async function handleGenerateAllNow() {
    setErrorMsg(null);
    setLoading(true);
    try {
      await apiFetch("/api/ai/generate", {
        method: "POST",
        body: JSON.stringify({ project_id: projectId }),
      });
      await loadAll();
      flashNotice("Full-stack application generated.");
    } catch (err: any) {
      setErrorMsg(err.message || "Generation failed.");
      setLoading(false);
    }
  }

  async function handleChatSend(messageText: string, applyImmediately: boolean) {
    if (!messageText.trim()) return;
    setErrorMsg(null);
    setChatBusy(true);
    try {
      const res = await apiFetch<any>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          project_id: projectId,
          message: messageText.trim(),
          apply_changes: applyImmediately,
        }),
      });
      setChatHistory((prev) => [...prev, res]);
      if (applyImmediately) {
        setPendingPlan(null);
        await loadAll();
        setActiveTab("preview");
        flashNotice("AI modification applied — live website preview updated!");
      } else {
        setPendingPlan({ message: messageText.trim(), plan: res.change_plan });
      }
      setChatInput("");
      setFloatingPrompt("");
    } catch (err: any) {
      setErrorMsg(err.message || "AI modification failed.");
    } finally {
      setChatBusy(false);
    }
  }

  async function handleApplyDesign(
    patch: Record<string, any>,
    brandProps?: { app_name?: string; hero_title?: string; tagline?: string }
  ) {
    setErrorMsg(null);
    setDesignSaving(true);
    const mergedPrefs = { ...activeDesign, ...patch };

    // Instant optimistic update so preview reflects every UI/UX change immediately without full-screen reload
    setProject((prev: any) => {
      if (!prev) return prev;
      const nextArtifacts = (prev.artifacts || []).map((a: any) => {
        if (a.artifact_name !== "ui_spec.json") return a;
        try {
          const parsed = JSON.parse(a.artifact_content);
          const nextSpec = {
            ...parsed,
            ...(brandProps?.app_name ? { app_name: brandProps.app_name } : {}),
            ...(brandProps?.hero_title !== undefined ? { hero_title: brandProps.hero_title } : {}),
            ...(brandProps?.tagline !== undefined ? { tagline: brandProps.tagline } : {}),
            ...(patch.footer_text !== undefined ? { footer_text: patch.footer_text } : {}),
            theme: {
              ...(parsed.theme || {}),
              mode: mergedPrefs.theme,
              accent_color: mergedPrefs.accent_color,
              secondary_color: mergedPrefs.secondary_color,
              font: mergedPrefs.font,
              font_scale: mergedPrefs.font_scale,
              layout: mergedPrefs.layout,
              card_style: mergedPrefs.card_style,
              button_style: mergedPrefs.button_style,
              border_radius: mergedPrefs.border_radius,
              density: mergedPrefs.density,
              shadow_glow: mergedPrefs.shadow_glow,
              background_effect: mergedPrefs.background_effect,
              animations_enabled: mergedPrefs.animations_enabled,
              striped_tables: mergedPrefs.striped_tables,
              hero_enabled: mergedPrefs.hero_enabled,
              dark_mode_toggle: mergedPrefs.dark_mode_toggle,
              show_role_switcher: mergedPrefs.show_role_switcher,
            },
          };
          return { ...a, artifact_content: JSON.stringify(nextSpec, null, 2) };
        } catch {
          return a;
        }
      });
      return {
        ...prev,
        project_name: brandProps?.app_name || prev.project_name,
        description: brandProps?.tagline !== undefined ? brandProps.tagline : prev.description,
        design_preferences: mergedPrefs,
        artifacts: nextArtifacts,
      };
    });

    try {
      const res = await apiFetch<{ ui_spec: any }>("/api/ai/frontend", {
        method: "POST",
        body: JSON.stringify({
          project_id: projectId,
          design_preferences: mergedPrefs,
          ...(brandProps?.app_name ? { app_name: brandProps.app_name } : {}),
          ...(brandProps?.hero_title !== undefined ? { hero_title: brandProps.hero_title } : {}),
          ...(brandProps?.tagline !== undefined ? { tagline: brandProps.tagline } : {}),
        }),
      });
      setProject((prev: any) => {
        if (!prev) return prev;
        const nextArtifacts = (prev.artifacts || []).map((a: any) =>
          a.artifact_name === "ui_spec.json"
            ? { ...a, artifact_content: JSON.stringify(res.ui_spec, null, 2) }
            : a
        );
        return { ...prev, artifacts: nextArtifacts };
      });
      flashNotice("UI/UX design & props saved to live preview.");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update design theme.");
    } finally {
      setDesignSaving(false);
    }
  }

  async function handleRunTests() {
    setErrorMsg(null);
    setTestingBusy(true);
    try {
      await apiFetch(`/api/projects/${projectId}/test`, { method: "POST" });
      const diag = await apiFetch(`/api/projects/${projectId}/debug`, {
        method: "POST",
        body: JSON.stringify({ apply_patch: false }),
      });
      setDebugDiagnostics(diag);
      await loadAll();
      setActiveTab("tests");
      flashNotice("Verification suite completed.");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to run verification tests.");
    } finally {
      setTestingBusy(false);
    }
  }

  async function handleApplyDebugPatch() {
    setErrorMsg(null);
    setTestingBusy(true);
    try {
      const res = await apiFetch<any>(`/api/projects/${projectId}/self-heal`, {
        method: "POST",
        body: JSON.stringify({ apply_patch: true }),
      });
      setSelfHealReport(res);
      await loadAll();
      flashNotice(res.stop_reason || "Self-Healing Agent completed verification.");
    } catch (err: any) {
      setErrorMsg(err.message || "Self-Healing Agent failed.");
    } finally {
      setTestingBusy(false);
    }
  }

  async function handleCompareVersions() {
    setErrorMsg(null);
    try {
      const diff = await apiFetch<any>(
        `/api/projects/${projectId}/versions/compare?v1=${compareV1}&v2=${compareV2}`
      );
      setVersionDiff(diff);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to compare versions.");
    }
  }

  async function handleRefreshSecurityAudit() {
    setErrorMsg(null);
    try {
      const audit = await apiFetch<any>(`/api/projects/${projectId}/security-audit`);
      setSecurityAudit(audit);
      flashNotice("Security audit scan completed.");
    } catch (err: any) {
      setErrorMsg(err.message || "Security audit failed.");
    }
  }

  async function handleRollback(versionNumber: number) {
    setErrorMsg(null);
    try {
      await apiFetch(`/api/projects/${projectId}/rollback`, {
        method: "POST",
        body: JSON.stringify({ version_number: versionNumber }),
      });
      await loadAll();
      flashNotice(`Rolled back to Version ${versionNumber}`);
    } catch (err: any) {
      setErrorMsg(err.message || "Rollback failed.");
    }
  }

  async function handleAddIntegration(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await apiFetch(`/api/projects/${projectId}/integrations`, {
        method: "POST",
        body: JSON.stringify({
          provider: integProvider,
          display_name: integName || `${integProvider.toUpperCase()} Service`,
          configuration_reference: { note: integConfigVal || "Configured via Studio" },
          secrets: integSecret ? { api_key: integSecret } : {},
          is_enabled: true,
        }),
      });
      setIntegName("");
      setIntegSecret("");
      setIntegConfigVal("");
      await loadAll();
      flashNotice("Integration saved securely (secrets encrypted server-side).");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save integration.");
    }
  }

  async function handleDeleteIntegration(id: number) {
    setErrorMsg(null);
    try {
      await apiFetch(`/api/projects/${projectId}/integrations/${id}`, { method: "DELETE" });
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to remove integration.");
    }
  }

  async function handleDeploy() {
    setErrorMsg(null);
    setDeployBusy(true);
    try {
      let envObj = {};
      if (deployEnvText.trim()) {
        try {
          envObj = JSON.parse(deployEnvText);
        } catch {
          setErrorMsg("Environment Variables must be valid JSON (e.g. {\"APP_ENV\": \"production\"}).");
          setDeployBusy(false);
          return;
        }
      }
      await apiFetch(`/api/projects/${projectId}/deploy`, {
        method: "POST",
        body: JSON.stringify({
          app_name: project.project_name,
          provider: deployProvider,
          env_config: envObj,
        }),
      });
      await loadAll();
      flashNotice("Website published! Click 'Visit Live Site' to open it.");
    } catch (err: any) {
      setErrorMsg(err.message || "Publish failed.");
    } finally {
      setDeployBusy(false);
    }
  }

  async function handleExportZip() {
    setErrorMsg(null);
    setExportBusy(true);
    try {
      await downloadProjectZip(projectId, project.project_name);
      flashNotice("Downloaded full-stack ZIP archive.");
    } catch (err: any) {
      setErrorMsg(err.message || "ZIP export failed.");
    } finally {
      setExportBusy(false);
    }
  }

  async function handleRunMultiAgent() {
    setAgentBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch("/api/multimodal/generate", {
        method: "POST",
        body: JSON.stringify({
          project_id: projectId,
          generation_mode: project.generation_mode || "multimodal",
          prompt: project.description,
          specification_override: project.specification,
          workflow_override: project.workflow,
        }),
      });
      await loadAll();
      flashNotice("9-Agent pipeline completed and Code Review report updated.");
    } catch (err: any) {
      setErrorMsg(err.message || "Multi-agent run failed.");
    } finally {
      setAgentBusy(false);
    }
  }

  async function handleRegenerateSection(section: string, instruction: string) {
    setRegenSectionBusy(section);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/projects/${projectId}/regenerate-section`, {
        method: "POST",
        body: JSON.stringify({ section, instruction }),
      });
      await loadAll();
      flashNotice(`Section '${section}' updated cleanly without rebuilding the entire app.`);
    } catch (err: any) {
      setErrorMsg(err.message || "Section regeneration failed.");
    } finally {
      setRegenSectionBusy(null);
    }
  }

  async function handleRunSimulation(scenarioOverride?: string) {
    const scenarioText = (scenarioOverride || simScenario).trim();
    if (!scenarioText) return;
    setSimBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/projects/${projectId}/simulate`, {
        method: "POST",
        body: JSON.stringify({
          scenario: scenarioText,
          synthetic_users_count: Number(simUsersCount) || 25,
        }),
      });
      await loadAll();
      flashNotice("Digital Twin synthetic simulation completed.");
    } catch (err: any) {
      setErrorMsg(err.message || "Simulation failed.");
    } finally {
      setSimBusy(false);
    }
  }

  async function handleRefreshQuality() {
    try {
      const q = await apiFetch<any>(`/api/projects/${projectId}/quality`);
      setQualityReport(q);
      flashNotice("Quality verification scan refreshed.");
    } catch (err: any) {
      setErrorMsg(err.message || "Quality refresh failed.");
    }
  }

  if (!user || loading || !project) {
    return (
      <div className="min-h-screen bg-[#06080f] flex items-center justify-center text-slate-300">
        <Loader2 className="h-6 w-6 animate-spin text-violet-400 mr-2" />
        Loading AI Preview Studio...
      </div>
    );
  }

  const latestTest = project.latest_test_run;

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100 flex flex-col">
      <Navbar />

      {/* Top Studio Header Bar */}
      <div className="border-b border-white/10 bg-[#090e1b] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:text-white"
            title="Back to Dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-white text-sm sm:text-base">{project.project_name}</h1>
              <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] text-cyan-300">
                {project.status}
              </span>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                Health {intelligence?.health_score ?? project.health_score}%
              </span>
            </div>
          </div>
        </div>

        {/* Center Studio Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#05070d] p-1 text-xs">
          {[
            { id: "preview", label: "Preview", icon: Eye },
            { id: "blueprint", label: "Blueprint", icon: Layers },
            { id: "agents", label: "Agents", icon: Cpu },
            { id: "terminal", label: "Terminal", icon: Terminal },
            { id: "twin", label: "Digital Twin", icon: Zap },
            { id: "quality", label: "Quality", icon: ShieldCheck },
            { id: "workflow", label: "Workflow", icon: GitBranch },
            { id: "database", label: "Database", icon: Database },
            { id: "apis", label: "APIs & Hub", icon: Globe },
            { id: "code", label: "Code", icon: Code2 },
            { id: "tests", label: "Tests & Heal", icon: Wrench },
            { id: "deploy", label: "Deploy", icon: Rocket },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as StudioTab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
                activeTab === t.id
                  ? "bg-gradient-to-r from-[#A100FF] to-[#0070AD] text-white shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleRunTests}
            disabled={testingBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10"
          >
            {testingBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 text-emerald-400" />}
            Run Tests
          </button>
          <button
            onClick={handleExportZip}
            disabled={exportBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/20"
          >
            <Download className="h-3.5 w-3.5" />
            Export ZIP
          </button>
          {project.status === "Published" && (
            <Link
              href={`/published/${projectId}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Visit Live Site
            </Link>
          )}
          <button
            onClick={handleDeploy}
            disabled={deployBusy}
            className="gradient-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white"
          >
            {deployBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
            {project.status === "Published" ? "Republish" : "Publish Website"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}
      {errorMsg && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/15 px-4 py-2 text-xs text-red-200">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="underline">Dismiss</button>
        </div>
      )}

      {/* THREE-PANEL STUDIO WORKSPACE */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4">
        {/* LEFT PANEL: Collapsible Architecture Explorer */}
        {leftCollapsed ? (
          <div className="hidden lg:flex lg:col-span-1 flex-col items-center py-3 glass-panel rounded-2xl">
            <button
              onClick={() => setLeftCollapsed(false)}
              title="Expand Explorer Panel"
              className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 hover:text-white"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        ) : (
        <aside className="lg:col-span-2 glass-panel rounded-2xl p-3.5 space-y-4 max-h-[calc(100vh-140px)] overflow-y-auto text-xs">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-semibold text-white">Explorer</span>
            <button
              onClick={() => setLeftCollapsed(true)}
              title="Collapse Explorer Panel"
              className="hidden lg:inline-flex rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </button>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Pages ({project.specification?.pages?.length || 0})</p>
            <div className="space-y-1">
              {(project.specification?.pages || []).map((p: any) => (
                <button
                  key={p.id}
                  onClick={() => setActiveTab("preview")}
                  className="w-full text-left rounded-lg px-2 py-1 text-slate-300 hover:bg-white/5 flex items-center justify-between"
                >
                  <span className="truncate">{p.name}</span>
                  <span className="text-[10px] text-cyan-400">{p.route}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Workflow Nodes ({project.workflow?.nodes?.length || 0})</p>
            <div className="space-y-1">
              {(project.workflow?.nodes || []).slice(0, 6).map((n: any) => (
                <button
                  key={n.node_id}
                  onClick={() => setActiveTab("workflow")}
                  className="w-full text-left rounded-lg px-2 py-1 text-slate-300 hover:bg-white/5 truncate"
                >
                  • {n.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Database Entities ({project.schema_data?.entities?.length || 0})</p>
            <div className="space-y-1">
              {(project.schema_data?.entities || []).map((e: any) => (
                <button
                  key={e.name}
                  onClick={() => setActiveTab("database")}
                  className="w-full text-left rounded-lg px-2 py-1 text-pink-200 hover:bg-white/5 truncate"
                >
                  ⛁ {e.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">API Endpoints ({project.endpoints?.length || 0})</p>
            <div className="space-y-1">
              {(project.endpoints || []).slice(0, 8).map((ep: any) => (
                <button
                  key={ep.id}
                  onClick={() => {
                    setSelectedEndpoint(ep);
                    setActiveTab("apis");
                  }}
                  className="w-full text-left rounded-lg px-2 py-1 text-slate-300 hover:bg-white/5 truncate font-mono text-[10px]"
                >
                  <span className="text-cyan-300 mr-1">{ep.method}</span>
                  {ep.endpoint}
                </button>
              ))}
            </div>
          </div>
        </aside>
        )}

        {/* CENTER PANEL: Main Studio Canvas */}
        <section className={`${leftCollapsed ? "lg:col-span-8" : "lg:col-span-7"} flex flex-col gap-3`}>
          <div className="glass-panel rounded-2xl p-4 flex-1">
            {!uiSpec && activeTab === "preview" ? (
              <div className="py-16 text-center space-y-4">
                <Sparkles className="mx-auto h-10 w-10 text-violet-400" />
                <h2 className="text-lg font-semibold text-white">Application Not Generated Yet</h2>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Click below to run the full AI workflow, database, API, and frontend synthesis pipeline for this project.
                </p>
                <button onClick={handleGenerateAllNow} className="gradient-btn rounded-xl px-6 py-2.5 text-sm font-semibold text-white">
                  Generate Application Now
                </button>
              </div>
            ) : activeTab === "preview" && uiSpec ? (
              <SandboxPreview
                projectId={projectId}
                uiSpec={uiSpec}
                sandboxData={project.sandbox_data || {}}
                onSandboxUpdate={(next) => setProject({ ...project, sandbox_data: next })}
                onRefresh={loadAll}
                versions={project.versions || []}
                onSwitchVersion={handleRollback}
                onDownloadProject={handleExportZip}
              />
            ) : activeTab === "blueprint" ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white">Interactive Application Blueprint &amp; Requirement Verification</h2>
                    <p className="text-xs text-slate-400">
                      Click any node to inspect component contracts, trace API dependencies, or regenerate a selected component.
                    </p>
                  </div>
                </div>

                {/* Node-based Visual Architecture Graph */}
                <ApplicationBlueprintGraph
                  specification={project.specification}
                  schemaData={project.schema_data}
                  endpoints={project.endpoints || []}
                  dependencyMatrix={intelligence?.dependency_matrix}
                  onRegenerateComponent={handleRegenerateSection}
                  busySection={regenSectionBusy}
                />

                {/* Architecture Layers Overview */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                  <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
                    <p className="text-cyan-300 font-semibold">Frontend Pages</p>
                    <p className="mt-1 text-xl font-bold text-white">{project.specification?.pages?.length || 0}</p>
                    <p className="text-[10px] text-slate-400">Next.js + Controlled UI</p>
                  </div>
                  <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3">
                    <p className="text-violet-300 font-semibold">Workflow Nodes</p>
                    <p className="mt-1 text-xl font-bold text-white">{project.workflow?.nodes?.length || 0}</p>
                    <p className="text-[10px] text-slate-400">Status: {project.workflow_validation_status || "pending"}</p>
                  </div>
                  <div className="rounded-xl border border-pink-500/30 bg-pink-500/10 p-3">
                    <p className="text-pink-300 font-semibold">Database Tables</p>
                    <p className="mt-1 text-xl font-bold text-white">{project.schema_data?.entities?.length || 0}</p>
                    <p className="text-[10px] text-slate-400">{project.database_preference}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                    <p className="text-emerald-300 font-semibold">REST APIs</p>
                    <p className="mt-1 text-xl font-bold text-white">{project.endpoints?.length || 0}</p>
                    <p className="text-[10px] text-slate-400">FastAPI + JWT RBAC</p>
                  </div>
                </div>

                {/* Cross-Layer Dependency Matrix */}
                {intelligence?.dependency_matrix?.length > 0 && (
                  <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-2.5">
                    <p className="text-xs font-bold text-white">Architecture Dependency Blueprint (Page → API → Entity → Workflow)</p>
                    <div className="space-y-2 text-[11px]">
                      {intelligence.dependency_matrix.map((dep: any, idx: number) => (
                        <div key={idx} className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold text-white">{dep.page}</span>
                            <span className="ml-2 font-mono text-cyan-300">{dep.route}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono">
                            <span className="rounded bg-pink-500/15 px-2 py-0.5 text-pink-300">DB: {dep.entity}</span>
                            <span className="rounded bg-violet-500/15 px-2 py-0.5 text-violet-300">
                              APIs: {(dep.apis || []).length}
                            </span>
                            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                              Nodes: {(dep.workflow_nodes || []).length}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Strict Requirement Verification Report */}
                {intelligence?.requirement_verification && (
                  <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-white">Requirement Verification Report</p>
                        <p className="text-[11px] text-slate-400">
                          {intelligence.requirement_verification.tests_executed
                            ? "Verified against generated pages, APIs, database entities, workflow, and test run."
                            : "Run Autonomous Tests to complete verification before requirements can be marked implemented."}
                        </p>
                      </div>
                      <div className="flex gap-2 text-[11px]">
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-300">
                          Implemented: {intelligence.requirement_verification.implemented_count}
                        </span>
                        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-amber-300">
                          Partial: {intelligence.requirement_verification.partial_count}
                        </span>
                        <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-red-300">
                          Missing: {intelligence.requirement_verification.missing_count}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      {(intelligence.requirement_verification.items || []).map((req: any) => (
                        <div key={req.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-3 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-white">
                              {req.id}: {req.requirement}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                req.status === "implemented"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : req.status === "partially_implemented"
                                    ? "bg-amber-500/15 text-amber-300"
                                    : "bg-red-500/15 text-red-300"
                              }`}
                            >
                              {req.status.replace("_", " ")}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2 text-[10px] text-slate-400">
                            {Object.entries(req.checks || {}).map(([k, ok]: any) => (
                              <span key={k} className={ok ? "text-emerald-300" : "text-amber-300"}>
                                {ok ? "✓" : "○"} {k.replace(/_/g, " ")}
                              </span>
                            ))}
                          </div>
                          {req.status !== "implemented" && req.missing_parts?.length > 0 && (
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-[11px] text-amber-300">
                                Pending: {req.missing_parts.join(", ")}
                              </span>
                              <button
                                onClick={handleRunTests}
                                className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[10px] text-cyan-200 hover:bg-cyan-500/20"
                              >
                                Verify via Tests
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Visual Comparison Workspace (for Screenshot / Multimodal builds) */}
                {multimodalOverview?.visual_comparison?.has_reference && (
                  <div className="rounded-xl border border-fuchsia-500/30 bg-[#05070d] p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-white flex items-center gap-2">
                          <ImageIcon className="h-4 w-4 text-fuchsia-400" />
                          Side-by-Side Visual Comparison Workspace
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Compares uploaded reference UI against generated layout tokens, navigation, and components.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded-full border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-1 font-semibold text-fuchsia-200">
                          Visual Similarity: {multimodalOverview.visual_comparison.similarity_score}%
                        </span>
                        <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-cyan-200">
                          Layout: {multimodalOverview.visual_comparison.layout_match ? "Exact Match" : "Adapted"}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {/* Left: Original Uploaded Screenshot */}
                      <div className="rounded-xl border border-white/10 bg-black/40 p-3 space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Original Reference Screenshot
                        </p>
                        {multimodalOverview.screenshots?.[0]?.image_data_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={multimodalOverview.screenshots[0].image_data_url}
                            alt="Uploaded reference UI"
                            className="max-h-60 w-full rounded-lg border border-white/10 object-contain bg-[#06080f]"
                          />
                        ) : (
                          <div className="h-40 flex items-center justify-center text-xs text-slate-500">
                            No reference image preview stored
                          </div>
                        )}
                        <div className="text-[11px] text-slate-400">
                          Detected layout:{" "}
                          <span className="text-slate-200">
                            {multimodalOverview.visual_comparison.reference_layout}
                          </span>
                        </div>
                      </div>

                      {/* Right: Generated Comparison Analysis & Section Regeneration */}
                      <div className="rounded-xl border border-white/10 bg-black/40 p-3 space-y-3 text-xs">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Generated Preview Alignment ({multimodalOverview.visual_comparison.generated_layout})
                        </p>
                        <div className="space-y-1.5">
                          <p className="text-[11px] text-emerald-300 font-semibold">
                            Matched Components ({multimodalOverview.visual_comparison.matched_components?.length || 0}):
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {(multimodalOverview.visual_comparison.matched_components || []).map((c: string) => (
                              <span key={c} className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-200">
                                ✓ {c}
                              </span>
                            ))}
                          </div>
                        </div>

                        {multimodalOverview.visual_comparison.missing_components?.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] text-amber-300 font-semibold">Missing / Divergent Components:</p>
                            <div className="flex flex-wrap gap-1">
                              {multimodalOverview.visual_comparison.missing_components.map((c: string) => (
                                <span key={c} className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-200">
                                  ○ {c}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {multimodalOverview.visual_comparison.layout_differences?.length > 0 && (
                          <ul className="list-disc pl-4 text-[11px] text-slate-300 space-y-0.5">
                            {multimodalOverview.visual_comparison.layout_differences.map((d: string, i: number) => (
                              <li key={i}>{d}</li>
                            ))}
                          </ul>
                        )}

                        <div className="pt-2 border-t border-white/10 space-y-1.5">
                          <p className="text-[11px] font-semibold text-cyan-300">
                            Regenerate Selected Sections (Targeted Update):
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {(multimodalOverview.visual_comparison.suggested_improvements || []).map((imp: any) => (
                              <button
                                key={imp.section + imp.label}
                                disabled={regenSectionBusy !== null}
                                onClick={() => handleRegenerateSection(imp.section, imp.instruction)}
                                className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                              >
                                <RefreshCw className={`h-3 w-3 ${regenSectionBusy === imp.section ? "animate-spin" : ""}`} />
                                {imp.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : activeTab === "agents" ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-violet-400" /> Multi-Agent AI Development Team
                    </h2>
                    <p className="text-xs text-slate-400">
                      9 specialized AI engineering agents with dependency tracking, parallel codegen, and automated Code Review.
                    </p>
                  </div>
                  <button
                    onClick={handleRunMultiAgent}
                    disabled={agentBusy}
                    className="gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {agentBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    {agentBusy ? "Executing 9 Agents..." : "Re-Run 9-Agent Pipeline"}
                  </button>
                </div>

                {multimodalOverview?.agent_runs?.length > 0 ? (
                  (() => {
                    const latestRun = multimodalOverview.agent_runs[0];
                    return (
                      <div className="space-y-4">
                        {/* Quality & Completeness Metrics */}
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                            <p className="text-emerald-300 font-semibold">Quality Score</p>
                            <p className="mt-1 text-2xl font-bold text-white">{latestRun.quality_score}%</p>
                            <p className="text-[10px] text-slate-400">Measured artifacts + review + QA</p>
                          </div>
                          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
                            <p className="text-cyan-300 font-semibold">Idea Completeness</p>
                            <p className="mt-1 text-2xl font-bold text-white">{latestRun.completeness_score}%</p>
                            <p className="text-[10px] text-slate-400">Requirements, schema, auth &amp; workflow</p>
                          </div>
                          <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3">
                            <p className="text-violet-300 font-semibold">Code Review Security</p>
                            <p className="mt-1 text-2xl font-bold text-white">
                              {latestRun.code_review?.security_score ?? 0}%
                            </p>
                            <p className="text-[10px] text-slate-400">
                              Verdict: {latestRun.code_review?.verdict || "pending"}
                            </p>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-[#05070d] p-3">
                            <p className="text-slate-300 font-semibold">Agents Executed</p>
                            <p className="mt-1 text-2xl font-bold text-white">{latestRun.agents?.length || 0}/9</p>
                            <p className="text-[10px] text-slate-400">Mode: {latestRun.execution_mode}</p>
                          </div>
                        </div>

                        {/* 9-Agent Pipeline Cards */}
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                          {(latestRun.agents || []).map((ag: any, idx: number) => (
                            <div key={ag.agent_id || idx} className="rounded-xl border border-white/10 bg-[#05070d] p-3.5 space-y-2 text-xs">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[10px] text-slate-500">Agent {idx + 1}</span>
                                  <h3 className="font-semibold text-white">{ag.name}</h3>
                                </div>
                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                  {ag.status}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300 leading-relaxed">{ag.summary}</p>
                              <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-white/5 text-[10px] text-slate-400">
                                <span>{ag.duration_ms} ms</span>
                                {ag.parallel_group && (
                                  <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-300">
                                    parallel: {ag.parallel_group}
                                  </span>
                                )}
                                {ag.depends_on?.length > 0 && (
                                  <span className="truncate max-w-[140px]">deps: {ag.depends_on.join(", ")}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Code Review Detailed Findings */}
                        {latestRun.code_review && (
                          <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-white">
                                Automated Code Review Report ({latestRun.code_review.files_reviewed} files,{" "}
                                {latestRun.code_review.total_lines_reviewed} lines inspected)
                              </span>
                              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-300">
                                Maintainability: {latestRun.code_review.maintainability_score}%
                              </span>
                            </div>
                            {(latestRun.code_review.findings || []).length === 0 ? (
                              <p className="text-emerald-300 text-[11px]">
                                Zero hardcoded secrets, injection patterns, or syntax issues detected in generated artifacts.
                              </p>
                            ) : (
                              <div className="space-y-1.5">
                                {latestRun.code_review.findings.map((f: any, idx: number) => (
                                  <div key={idx} className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px]">
                                    <span className="font-semibold text-amber-200">[{f.severity}] {f.file}:</span>{" "}
                                    <span className="text-slate-200">{f.message}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()
                ) : (
                  <div className="rounded-xl border border-white/10 bg-[#05070d] p-6 text-center text-xs text-slate-400 space-y-3">
                    <p>No 9-agent execution trace recorded for this legacy project yet.</p>
                    <button
                      onClick={handleRunMultiAgent}
                      disabled={agentBusy}
                      className="gradient-btn rounded-xl px-4 py-2 text-xs font-semibold text-white"
                    >
                      Run 9-Agent Pipeline Now
                    </button>
                  </div>
                )}
              </div>
            ) : activeTab === "twin" ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Zap className="h-4 w-4 text-cyan-400" /> AI Application Digital Twin &amp; Simulation Engine
                    </h2>
                    <p className="text-xs text-slate-400">
                      Test multi-user scenarios, authentication failures, CRUD workflows, and state transitions in an isolated synthetic sandbox.
                    </p>
                  </div>
                  <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[10px] font-semibold text-cyan-200">
                    Isolated Synthetic Sandbox (Non-Production)
                  </span>
                </div>

                {/* Scenario Composer */}
                <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap gap-2">
                    {[
                      "Simulate 100 students logging in and submitting attendance requests.",
                      "Test whether an admin can create a student account, assign courses, and generate a report.",
                      "Simulate invalid login attempts and check the application's response.",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSimScenario(preset)}
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-white text-left"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-slate-400 mb-1">Simulation Scenario</label>
                      <textarea
                        rows={2}
                        value={simScenario}
                        onChange={(e) => setSimScenario(e.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-slate-900 p-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Synthetic Users</label>
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-cyan-400" />
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={simUsersCount}
                          onChange={(e) => setSimUsersCount(Number(e.target.value) || 25)}
                          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <button
                        onClick={() => handleRunSimulation()}
                        disabled={simBusy || !simScenario.trim()}
                        className="mt-2 w-full gradient-btn inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {simBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                        {simBusy ? "Simulating..." : "Run Simulation"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Latest Simulation Trace */}
                {simulations.length > 0 ? (
                  (() => {
                    const latestSim = simulations[0];
                    return (
                      <div className="space-y-4">
                        <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-bold text-white">Scenario Trace #{latestSim.id}:</span>{" "}
                              <span className="text-slate-300">{latestSim.scenario}</span>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                                latestSim.status === "passed"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-amber-500/15 text-amber-300"
                              }`}
                            >
                              {latestSim.status} ({latestSim.summary?.passed || 0}/{latestSim.summary?.total_steps || 0} passed)
                            </span>
                          </div>
                          <p className="text-[11px] text-cyan-300/90">{latestSim.simulation_notice}</p>

                          <div className="space-y-2 pt-2">
                            {(latestSim.steps || []).map((st: any) => (
                              <div
                                key={st.step_number}
                                className="rounded-lg border border-white/10 bg-white/[0.02] p-3 space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    {st.status === "passed" ? (
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                    ) : st.status === "warning" ? (
                                      <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                                    ) : (
                                      <XCircle className="h-3.5 w-3.5 text-red-400" />
                                    )}
                                    <span className="font-semibold text-white">
                                      Step {st.step_number} [{st.actor}]: {st.user_action}
                                    </span>
                                  </div>
                                  <span className="font-mono text-[10px] text-cyan-300">{st.api_request}</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-400">
                                  <div>Page: <span className="text-slate-200">{st.page_transition}</span></div>
                                  <div>DB Op: <span className="text-pink-300">{st.db_operation}</span></div>
                                  <div>State: <span className="text-emerald-300">{st.state_delta}</span></div>
                                </div>
                                {st.root_cause && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                                    <span>Root cause: {st.root_cause}</span>
                                    {st.suggested_fix && (
                                      <button
                                        onClick={() => handleChatSend(st.suggested_fix, true)}
                                        className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/25"
                                      >
                                        Apply Fix via AI Editor
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="rounded-xl border border-white/10 bg-[#05070d] p-6 text-center text-xs text-slate-400">
                    Choose a preset scenario above or write your own to simulate synthetic users and inspect step-by-step execution traces.
                  </div>
                )}
              </div>
            ) : activeTab === "terminal" ? (
              <LiveTerminalPanel projectId={projectId} onJobActionComplete={loadAll} />
            ) : activeTab === "quality" ? (
              <QualityReportPanel
                quality={qualityReport}
                onRunTests={handleRunTests}
                onSelfHeal={handleApplyDebugPatch}
                onAddFeature={(p) => handleChatSend(p, true)}
                onRefreshQuality={handleRefreshQuality}
                busy={testingBusy}
              />
            ) : activeTab === "workflow" ? (
              project.workflow ? (
                <WorkflowGraph
                  workflow={project.workflow as WorkflowSpec}
                  validationReport={project.workflow_validation_report}
                  editable={true}
                  onValidate={async (updated) => {
                    try {
                      const rep = await apiFetch("/api/workflow/validate", {
                        method: "POST",
                        body: JSON.stringify({ project_id: projectId, workflow: updated }),
                      });
                      setProject({ ...project, workflow: updated, workflow_validation_report: rep });
                    } catch (err: any) {
                      setErrorMsg(err.message || "Workflow validation failed.");
                    }
                  }}
                  onSaveWorkflow={async (updated) => {
                    try {
                      const saved = await apiFetch<any>(`/api/projects/${projectId}/workflow`, {
                        method: "PUT",
                        body: JSON.stringify({ workflow: updated }),
                      });
                      setProject({
                        ...project,
                        workflow: saved.workflow,
                        workflow_validation_report: saved.validation_report,
                      });
                      flashNotice("Workflow saved & validated.");
                    } catch (err: any) {
                      setErrorMsg(err.message || "Failed to save workflow.");
                    }
                  }}
                />
              ) : (
                <p className="text-sm text-slate-400">No workflow generated yet.</p>
              )
            ) : activeTab === "database" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white">AI Database Architect &amp; ER Diagram</h2>
                    <p className="text-xs text-slate-400">
                      {project.database_preference} schema, relationships, validation rules, and Alembic migrations.
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        await apiFetch(`/api/projects/${projectId}/migrations`, { method: "POST" });
                        await apiFetch("/api/ai/apis", {
                          method: "POST",
                          body: JSON.stringify({ project_id: projectId }),
                        });
                        await loadAll();
                        flashNotice("Regenerated SQL DDL, migrations, and synced CRUD APIs.");
                      } catch (err: any) {
                        setErrorMsg(err.message || "Failed to regenerate database schema.");
                      }
                    }}
                    className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
                  >
                    Sync Migrations &amp; CRUD APIs
                  </button>
                </div>
                {project.schema_data && <ERDiagram schemaData={project.schema_data} />}
                {project.specification?.validation_rules?.length > 0 && (
                  <div className="rounded-xl border border-white/10 bg-[#05070d] p-3.5">
                    <p className="text-xs font-semibold text-amber-300 mb-2">Schema Validation Rules</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-300">
                      {project.specification.validation_rules.map((rule: string, i: number) => (
                        <div key={i}>• {rule}</div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-300 mb-1.5">PostgreSQL SQL DDL</p>
                    <pre className="max-h-60 overflow-auto rounded-xl border border-white/10 bg-[#05070d] p-3 text-[11px] font-mono text-cyan-200">
                      {project.sql_ddl || "-- No DDL"}
                    </pre>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-300 mb-1.5">Alembic Migration Script</p>
                    <pre className="max-h-60 overflow-auto rounded-xl border border-white/10 bg-[#05070d] p-3 text-[11px] font-mono text-violet-200">
                      {project.migration_content || "# No migration"}
                    </pre>
                  </div>
                </div>
              </div>
            ) : activeTab === "apis" ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div className="md:col-span-5 space-y-1.5 max-h-96 overflow-y-auto pr-1">
                    <p className="text-xs font-semibold text-slate-300 mb-2">REST Endpoints</p>
                    {(project.endpoints || []).map((ep: any) => (
                      <button
                        key={ep.id}
                        onClick={() => {
                          setSelectedEndpoint(ep);
                          setApiTestResponse("");
                        }}
                        className={`w-full text-left rounded-xl border p-2.5 text-xs transition ${
                          selectedEndpoint?.id === ep.id
                            ? "border-cyan-400/60 bg-cyan-500/10"
                            : "border-white/10 bg-[#05070d] hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-mono">
                          <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-300">
                            {ep.method}
                          </span>
                          <span className="truncate text-white">{ep.endpoint}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">{ep.specification?.summary}</p>
                      </button>
                    ))}
                  </div>

                  <div className="md:col-span-7 rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-3 text-xs">
                    {selectedEndpoint ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-cyan-300">
                            {selectedEndpoint.method} {selectedEndpoint.endpoint}
                          </span>
                          <button
                            onClick={async () => {
                              try {
                                const entity = selectedEndpoint.specification?.entity;
                                if (selectedEndpoint.method === "GET" && entity && entity !== "users") {
                                  const r = await apiFetch(`/api/projects/${projectId}/preview`, {
                                    method: "POST",
                                    body: JSON.stringify({ action_type: "query", entity }),
                                  });
                                  setApiTestResponse(JSON.stringify(r, null, 2));
                                } else {
                                  setApiTestResponse(
                                    JSON.stringify(
                                      {
                                        simulated_status: 200,
                                        auth_required: selectedEndpoint.specification?.auth_required,
                                        sample_response: selectedEndpoint.specification?.response_format,
                                      },
                                      null,
                                      2
                                    )
                                  );
                                }
                              } catch (err: any) {
                                setErrorMsg(err.message || "Failed to test endpoint.");
                              }
                            }}
                            className="gradient-btn rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                          >
                            Test Endpoint
                          </button>
                        </div>
                        <p className="text-slate-300">{selectedEndpoint.specification?.summary}</p>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="rounded-lg bg-white/5 p-2">
                            <p className="text-slate-400">Auth & Roles</p>
                            <p className="text-white mt-0.5">
                              {selectedEndpoint.specification?.auth_required ? "JWT Required" : "Public"} (
                              {(selectedEndpoint.specification?.roles || []).join(", ")})
                            </p>
                          </div>
                          <div className="rounded-lg bg-white/5 p-2">
                            <p className="text-slate-400">Entity</p>
                            <p className="text-pink-300 mt-0.5 font-mono">{selectedEndpoint.specification?.entity}</p>
                          </div>
                        </div>
                        {selectedEndpoint.specification?.request_body && (
                          <div>
                            <p className="text-slate-400 mb-1">Request Body Schema</p>
                            <pre className="rounded-lg bg-black/50 p-2 text-[11px] text-amber-200 overflow-x-auto">
                              {JSON.stringify(selectedEndpoint.specification.request_body, null, 2)}
                            </pre>
                          </div>
                        )}
                        {apiTestResponse && (
                          <div>
                            <p className="text-emerald-300 mb-1">Response Preview</p>
                            <pre className="max-h-40 overflow-auto rounded-lg bg-black/60 p-2 text-[11px] text-emerald-200">
                              {apiTestResponse}
                            </pre>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-slate-400">Select an endpoint to inspect & test.</p>
                    )}
                  </div>
                </div>

                {/* External Integrations Hub */}
                <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Shield className="h-4 w-4 text-emerald-400" />
                      External API Integration Hub (Server-Side Secret Vault)
                    </h3>
                  </div>
                  <form onSubmit={handleAddIntegration} className="grid grid-cols-1 gap-2 sm:grid-cols-4 text-xs">
                    <select
                      value={integProvider}
                      onChange={(e) => setIntegProvider(e.target.value)}
                      className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-white"
                    >
                      {Object.keys(integrationsCatalog).map((k) => (
                        <option key={k} value={k}>
                          {integrationsCatalog[k]?.name || k}
                        </option>
                      ))}
                    </select>
                    <input
                      value={integName}
                      onChange={(e) => setIntegName(e.target.value)}
                      placeholder="Display name"
                      className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-white"
                    />
                    <input
                      type="password"
                      value={integSecret}
                      onChange={(e) => setIntegSecret(e.target.value)}
                      placeholder="API Secret Key (encrypted)"
                      className="rounded-lg border border-white/10 bg-slate-900 px-2.5 py-2 text-white"
                    />
                    <button type="submit" className="gradient-btn rounded-lg px-3 py-2 font-semibold text-white flex items-center justify-center gap-1">
                      <Plus className="h-3.5 w-3.5" /> Connect
                    </button>
                  </form>
                  <div className="space-y-1.5">
                    {(project.integrations || []).map((ig: any) => (
                      <div key={ig.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs">
                        <div>
                          <span className="font-semibold text-white">{ig.display_name}</span>
                          <span className="ml-2 text-slate-400">({ig.provider})</span>
                          {ig.has_secrets && (
                            <span className="ml-2 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              Secret Encrypted
                            </span>
                          )}
                        </div>
                        <button onClick={() => handleDeleteIntegration(ig.id)} className="text-slate-400 hover:text-red-400">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : activeTab === "code" ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="md:col-span-4 space-y-1 max-h-[520px] overflow-y-auto pr-1">
                  <p className="text-xs font-semibold text-slate-400 mb-2">Generated Files</p>
                  {(project.artifacts || []).map((art: any) => (
                    <button
                      key={art.id}
                      onClick={() => setSelectedArtifactName(art.artifact_name)}
                      className={`w-full text-left rounded-lg px-2.5 py-2 text-xs flex items-center gap-2 transition ${
                        selectedArtifactName === art.artifact_name
                          ? "bg-violet-600/25 text-white border border-violet-500/40"
                          : "text-slate-300 hover:bg-white/5"
                      }`}
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate font-mono text-[11px]">{art.artifact_name}</span>
                    </button>
                  ))}
                </div>
                <div className="md:col-span-8 h-[520px] rounded-xl overflow-hidden border border-white/10">
                  <MonacoEditor
                    height="520px"
                    theme="vs-dark"
                    language={
                      selectedArtifactName.endsWith(".py")
                        ? "python"
                        : selectedArtifactName.endsWith(".json")
                          ? "json"
                          : "typescript"
                    }
                    value={selectedArtifact?.artifact_content || "// Select a file to view generated code"}
                    options={{ readOnly: true, minimap: { enabled: false }, fontSize: 12 }}
                  />
                </div>
              </div>
            ) : activeTab === "tests" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">Autonomous AI Testing &amp; Self-Healing Agent</h2>
                    <p className="text-xs text-slate-400">
                      {latestTest?.summary?.verification_scope || "Requirement-derived test verification across pages, forms, buttons, auth, APIs, and Python AST."}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleRunTests} disabled={testingBusy} className="gradient-btn rounded-xl px-4 py-2 text-xs font-semibold text-white">
                      {testingBusy ? "Running..." : "Run Autonomous Tests"}
                    </button>
                    <button onClick={handleApplyDebugPatch} disabled={testingBusy} className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25">
                      Run Self-Healing Agent
                    </button>
                  </div>
                </div>

                {selfHealReport && (
                  <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-4 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-cyan-200">
                        Self-Healing Agent Report (Attempts: {selfHealReport.attempts_executed}/{selfHealReport.max_attempts})
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${selfHealReport.loop_prevented ? "bg-amber-500/20 text-amber-200" : "bg-emerald-500/20 text-emerald-200"}`}>
                        {selfHealReport.loop_prevented ? "Loop Guard Triggered" : "Verified"}
                      </span>
                    </div>
                    <p className="text-slate-200">{selfHealReport.stop_reason}</p>
                    {(selfHealReport.repair_history || []).map((rh: any) => (
                      <div key={rh.attempt} className="rounded-lg bg-black/40 p-2.5 text-[11px] text-slate-300">
                        <strong>Attempt {rh.attempt}:</strong> {(rh.actions || []).join("; ")} → Passed: {rh.passed_after}, Failed: {rh.failed_after}
                      </div>
                    ))}
                  </div>
                )}

                {latestTest ? (
                  <>
                    <div className="grid grid-cols-4 gap-3">
                      <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3">
                        <p className="text-[11px] text-emerald-300">Passed</p>
                        <p className="text-2xl font-bold text-white">{latestTest.passed_count}</p>
                      </div>
                      <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3">
                        <p className="text-[11px] text-red-300">Failed</p>
                        <p className="text-2xl font-bold text-white">{latestTest.failed_count}</p>
                      </div>
                      <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3">
                        <p className="text-[11px] text-amber-300">Warnings</p>
                        <p className="text-2xl font-bold text-white">{latestTest.warning_count}</p>
                      </div>
                      <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/30 p-3">
                        <p className="text-[11px] text-cyan-300">Coverage</p>
                        <p className="text-2xl font-bold text-white">{latestTest.coverage_percent}%</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {(latestTest.results || []).map((r: any) => (
                        <div key={r.test_id} className="rounded-xl border border-white/10 bg-[#05070d] p-3.5 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white">
                              [{r.test_id}] {r.name}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                r.status === "passed"
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : r.status === "failed"
                                    ? "bg-red-500/15 text-red-300"
                                    : "bg-amber-500/15 text-amber-300"
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                          <p className="text-slate-300">{r.message}</p>
                          {r.probable_cause && (
                            <p className="text-amber-300">Probable Cause: {r.probable_cause} | Fix: {r.suggested_fix}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-400">No tests run yet. Click &ldquo;Run Tests&rdquo; above.</p>
                )}

                {debugDiagnostics?.patch_summary && (
                  <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-4 text-xs text-violet-200">
                    <p className="font-semibold">AI Debugging Assistant:</p>
                    <p className="mt-1">{debugDiagnostics.patch_summary}</p>
                  </div>
                )}
              </div>
            ) : (
              /* SECURITY AUDIT, HEALTH, VERSION DIFF & DEPLOYMENT */
              <div className="space-y-5">
                {/* AI Security Audit */}
                {securityAudit && (
                  <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-emerald-400" />
                        <h3 className="text-sm font-bold text-white">
                          AI Security Audit Score: {securityAudit.security_score}/100
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            securityAudit.status === "secure"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : securityAudit.status === "warnings"
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-red-500/15 text-red-300"
                          }`}
                        >
                          {securityAudit.status}
                        </span>
                      </div>
                      <button
                        onClick={handleRefreshSecurityAudit}
                        className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                      >
                        Re-Run Security Scan
                      </button>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {(securityAudit.findings || []).map((f: any) => (
                        <div key={f.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white">[{f.id}] {f.title}</span>
                            <span className={`text-[10px] uppercase font-semibold ${f.status === "passed" ? "text-emerald-300" : f.status === "warning" ? "text-amber-300" : "text-red-300"}`}>
                              {f.status} ({f.severity})
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 mt-0.5">{f.detail}</p>
                          {f.remediation && <p className="text-[11px] text-amber-300 mt-0.5">Fix: {f.remediation}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {intelligence && (
                  <>
                    <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <Activity className="h-4 w-4 text-emerald-400" />
                          AI Application Health Score: {intelligence.health_score}/100
                        </h3>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{intelligence.project_explanation}</p>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                        {(intelligence.breakdown || []).map((b: any) => (
                          <div key={b.area} className="rounded-lg bg-white/5 p-2 text-[11px]">
                            <p className="text-slate-400 truncate">{b.area}</p>
                            <p className="font-bold text-cyan-300">{b.points}/{b.max}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Smart Missing-Feature Detection */}
                    {intelligence.missing_feature_suggestions?.length > 0 && (
                      <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-4 space-y-2">
                        <p className="text-xs font-bold text-violet-200">Smart Missing-Feature Suggestions</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {intelligence.missing_feature_suggestions.map((sug: any) => (
                            <div key={sug.title} className="rounded-lg bg-[#05070d]/80 p-3 text-xs flex flex-col justify-between gap-2">
                              <div>
                                <p className="font-semibold text-white">{sug.title}</p>
                                <p className="text-[11px] text-slate-400 mt-0.5">{sug.reason}</p>
                              </div>
                              <button
                                onClick={() => handleChatSend(sug.prompt, true)}
                                className="self-start rounded-lg bg-violet-600/30 border border-violet-500/40 px-2.5 py-1 text-[11px] text-violet-200 hover:bg-violet-600/50"
                              >
                                + Add via AI Editor
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Requirement-to-Application Mapping */}
                    {intelligence.requirement_mapping?.length > 0 && (
                      <div className="rounded-xl border border-white/10 bg-[#05070d] p-4">
                        <p className="text-xs font-bold text-white mb-2">Live Requirement-to-Application Mapping</p>
                        <div className="space-y-1.5 text-[11px]">
                          {intelligence.requirement_mapping.map((m: any) => (
                            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-white/5 px-2.5 py-1.5">
                              <span className="text-slate-200">{m.id}: {m.requirement}</span>
                              <span className="font-mono text-cyan-300">
                                {m.page} → {m.api} → {m.entity}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Deployment Workflow */}
                <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Rocket className="h-4 w-4 text-cyan-400" /> Application Deployment & Publishing
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                    <div>
                      <label className="block text-slate-400 mb-1">Target Provider</label>
                      <select
                        value={deployProvider}
                        onChange={(e) => setDeployProvider(e.target.value)}
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white"
                      >
                        <option value="idea2app-sandbox">Idea2App Live Sandbox Preview</option>
                        <option value="render">Render (Backend + Postgres Package)</option>
                        <option value="vercel">Vercel (Next.js Frontend Package)</option>
                        <option value="railway">Railway (Full-Stack Docker Package)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Environment Variables (JSON)</label>
                      <input
                        value={deployEnvText}
                        onChange={(e) => setDeployEnvText(e.target.value)}
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 font-mono text-white"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={handleDeploy} disabled={deployBusy} className="gradient-btn rounded-xl px-4 py-2 text-xs font-semibold text-white">
                      {deployBusy ? "Deploying..." : "Publish / Package App"}
                    </button>
                    <button onClick={handleExportZip} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-white hover:bg-white/10">
                      Download Full Source ZIP
                    </button>
                  </div>
                  {project.latest_deployment && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-emerald-200 font-semibold">
                          Status: <strong className="uppercase">{project.latest_deployment.status}</strong> ({project.latest_deployment.provider})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const url = `${window.location.origin}/published/${projectId}`;
                              navigator.clipboard.writeText(url);
                              flashNotice("Published website URL copied to clipboard!");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-black/60"
                          >
                            <Copy className="h-3 w-3" /> Copy Link
                          </button>
                          <Link
                            href={`/published/${projectId}`}
                            target="_blank"
                            className="gradient-btn inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                          >
                            <ExternalLink className="h-3 w-3" /> Open Published Website
                          </Link>
                        </div>
                      </div>
                      <pre className="whitespace-pre-wrap text-slate-300 font-mono text-[11px] max-h-36 overflow-auto bg-black/40 rounded-lg p-2.5">
                        {project.latest_deployment.deployment_logs}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Version History, Comparison & Rollback */}
                <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <History className="h-4 w-4 text-violet-400" /> Version Control, Comparison &amp; Rollback
                    </h3>
                    {(project.versions || []).length >= 2 && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <select
                          value={compareV1}
                          onChange={(e) => setCompareV1(Number(e.target.value))}
                          className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] text-white"
                        >
                          {(project.versions || []).map((v: any) => (
                            <option key={v.id} value={v.version_number}>v{v.version_number}</option>
                          ))}
                        </select>
                        <span className="text-slate-400">vs</span>
                        <select
                          value={compareV2}
                          onChange={(e) => setCompareV2(Number(e.target.value))}
                          className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-[11px] text-white"
                        >
                          {(project.versions || []).map((v: any) => (
                            <option key={v.id} value={v.version_number}>v{v.version_number}</option>
                          ))}
                        </select>
                        <button
                          onClick={handleCompareVersions}
                          className="rounded-lg border border-cyan-500/30 bg-cyan-500/15 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/25"
                        >
                          Compare
                        </button>
                      </div>
                    )}
                  </div>

                  {versionDiff && (
                    <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-[11px] space-y-1">
                      <p className="font-semibold text-cyan-200">
                        Diff: v{versionDiff.from_version} → v{versionDiff.to_version}
                      </p>
                      <p className="text-slate-200">
                        App Name: {versionDiff.app_name?.from} → {versionDiff.app_name?.to}
                      </p>
                      {versionDiff.pages_added?.length > 0 && (
                        <p className="text-emerald-300">+ Pages Added: {versionDiff.pages_added.join(", ")}</p>
                      )}
                      {versionDiff.pages_removed?.length > 0 && (
                        <p className="text-red-300">- Pages Removed: {versionDiff.pages_removed.join(", ")}</p>
                      )}
                      {versionDiff.entities_added?.length > 0 && (
                        <p className="text-emerald-300">+ Tables Added: {versionDiff.entities_added.join(", ")}</p>
                      )}
                      {Object.keys(versionDiff.design_changes || {}).length > 0 && (
                        <p className="text-violet-200">
                          Design Changes: {Object.keys(versionDiff.design_changes).join(", ")}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5 text-xs">
                    {(project.versions || []).map((v: any) => (
                      <div key={v.id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
                        <div>
                          <span className="font-semibold text-cyan-300">v{v.version_number}</span>
                          <span className="ml-2 text-slate-200">{v.change_summary}</span>
                        </div>
                        <button
                          onClick={() => handleRollback(v.version_number)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                        >
                          <RotateCcw className="h-3 w-3" /> Rollback
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Floating AI Prompt Bar under Preview Canvas */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleChatSend(floatingPrompt, true);
            }}
            className="glass-panel rounded-2xl p-2.5 flex items-center gap-2"
          >
            <Wand2 className="h-4 w-4 text-violet-400 ml-2 shrink-0" />
            <input
              value={floatingPrompt}
              onChange={(e) => setFloatingPrompt(e.target.value)}
              placeholder='Ask AI to modify your app (e.g., "Add an announcements page" or "Change login to glassmorphism dark mode")...'
              className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatBusy || !floatingPrompt.trim()}
              className="gradient-btn rounded-xl px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {chatBusy ? "Applying..." : "Apply AI Edit"}
            </button>
          </form>
        </section>

        {/* RIGHT PANEL: AI Conversational Assistant & Design Settings */}
        <aside className="lg:col-span-3 glass-panel rounded-2xl p-4 flex flex-col max-h-[calc(100vh-140px)]">
          <div className="flex gap-1 rounded-xl border border-white/10 bg-[#05070d] p-1 text-xs mb-3">
            <button
              onClick={() => setRightTab("assistant")}
              className={`flex-1 rounded-lg py-1.5 font-medium flex items-center justify-center gap-1.5 ${
                rightTab === "assistant" ? "bg-violet-600 text-white" : "text-slate-400"
              }`}
            >
              <Bot className="h-3.5 w-3.5" /> AI Editor
            </button>
            <button
              onClick={() => setRightTab("design")}
              className={`flex-1 rounded-lg py-1.5 font-medium flex items-center justify-center gap-1.5 ${
                rightTab === "design" ? "bg-cyan-600 text-white" : "text-slate-400"
              }`}
            >
              <Palette className="h-3.5 w-3.5" /> Design & Props
            </button>
          </div>

          {rightTab === "assistant" ? (
            <>
              <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
                {chatHistory.length === 0 && (
                  <div className="rounded-xl border border-white/10 bg-[#05070d] p-3 text-slate-400 space-y-2">
                    <p className="font-semibold text-slate-200">AI Website &amp; App Editor</p>
                    <p>Tell me what to change on your website — text, titles, pages, fields, colors, or layouts.</p>
                    <div className="space-y-1 pt-1">
                      {[
                        "Change website title to EduPulse Portal",
                        "Change tagline to Smart campus portal for students and faculty",
                        "Add a Library Books page with title, author, status",
                        "Add phone column to students",
                        "Add a dark glassmorphism theme with cyan color",
                      ].map((ex) => (
                        <button
                          key={ex}
                          onClick={() => setChatInput(ex)}
                          className="block w-full text-left rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] text-cyan-300 hover:bg-white/10"
                        >
                          &ldquo;{ex}&rdquo;
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {chatHistory.map((msg) => (
                  <div key={msg.id} className="space-y-2">
                    <div className="rounded-xl bg-violet-600/20 border border-violet-500/30 p-2.5 text-slate-100 ml-4">
                      {msg.user_message}
                    </div>
                    <div className="rounded-xl bg-[#05070d] border border-white/10 p-2.5 text-slate-300 mr-2 whitespace-pre-wrap">
                      {msg.assistant_response}
                    </div>
                  </div>
                ))}

                {pendingPlan && (
                  <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3 space-y-2">
                    <p className="font-semibold text-cyan-200">Pending Modification Plan</p>
                    <p className="text-[11px] text-slate-200">{pendingPlan.plan.change_summary}</p>
                    <button
                      onClick={() => handleChatSend(pendingPlan.message, true)}
                      disabled={chatBusy}
                      className="gradient-btn w-full rounded-lg py-1.5 text-xs font-semibold text-white"
                    >
                      Confirm & Apply Plan
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-white/10 space-y-2">
                <textarea
                  rows={2}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (!chatBusy && chatInput.trim()) {
                        handleChatSend(chatInput, true);
                      }
                    }
                  }}
                  placeholder="Describe any website change and press Enter..."
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] p-2.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => handleChatSend(chatInput, false)}
                    disabled={chatBusy || !chatInput.trim()}
                    className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2 text-xs text-slate-200 hover:bg-white/10 disabled:opacity-50"
                  >
                    Preview Plan
                  </button>
                  <button
                    onClick={() => handleChatSend(chatInput, true)}
                    disabled={chatBusy || !chatInput.trim()}
                    className="flex-1 gradient-btn rounded-xl py-2 text-xs font-semibold text-white flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> Apply
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4 text-xs overflow-y-auto pr-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">All UI/UX Design &amp; Props</span>
                {designSaving && <span className="text-[10px] text-cyan-300">Saving...</span>}
              </div>

              {/* Brand & Website Text Props */}
              <div className="rounded-xl border border-white/10 bg-[#05070d] p-3 space-y-2">
                <p className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">Website Props</p>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">App Title</label>
                  <input
                    value={propAppName}
                    onChange={(e) => setPropAppName(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-[11px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Hero Heading</label>
                  <input
                    value={propHeroTitle}
                    onChange={(e) => setPropHeroTitle(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-[11px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Tagline / Subtitle</label>
                  <textarea
                    rows={2}
                    value={propTagline}
                    onChange={(e) => setPropTagline(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-[11px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Custom Footer Text</label>
                  <input
                    value={propFooterText}
                    onChange={(e) => setPropFooterText(e.target.value)}
                    placeholder={`${propAppName || "App"} • Powered by Idea2App`}
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-[11px] text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleApplyDesign(
                      { footer_text: propFooterText },
                      { app_name: propAppName, hero_title: propHeroTitle, tagline: propTagline }
                    )
                  }
                  className="gradient-btn w-full rounded-lg py-1.5 text-[11px] font-semibold text-white"
                >
                  Apply Website Props
                </button>
              </div>

              {/* 20 Premium Theme Presets + AI Theme Recommendation */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-slate-400 font-medium">20 Premium Theme Presets</p>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const rec = await apiFetch<any>("/api/ai/recommend-theme", {
                          method: "POST",
                          body: JSON.stringify({ prompt: project?.description || propAppName || "SaaS web app" }),
                        });
                        if (rec?.design_preferences) {
                          await handleApplyDesign(rec.design_preferences);
                          flashNotice(`AI Recommended '${rec.recommended_theme_name}'`);
                        }
                      } catch {
                        // ignore
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                  >
                    <Wand2 className="h-3 w-3" /> AI Recommend Theme
                  </button>
                </div>
                <select
                  value={activeDesign.theme}
                  onChange={(e) => {
                    const p = THEME_PRESETS.find((t) => t.id === e.target.value);
                    if (p) {
                      handleApplyDesign({
                        theme: p.id,
                        accent_color: p.accent_color,
                        secondary_color: p.secondary_color,
                        highlight_color: p.highlight_color,
                        font: p.font,
                        layout: p.layout,
                        card_style: p.card_style,
                        button_style: p.button_style,
                        border_radius: p.border_radius,
                        density: p.density,
                        shadow_glow: p.shadow_glow,
                        glass_opacity: p.glass_opacity,
                        background_effect: p.background_effect,
                      });
                    }
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2.5 py-2 text-[11px] text-white"
                >
                  {THEME_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.isLight ? "Light" : "Dark"})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                  {THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() =>
                        handleApplyDesign({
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
                        })
                      }
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] transition ${
                        activeDesign.theme === preset.id
                          ? "border-cyan-400 bg-cyan-500/20 text-white font-semibold"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ background: `linear-gradient(135deg, ${preset.accent_color}, ${preset.secondary_color})` }}
                      />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary, Secondary, Highlight Color Pickers & 13 Named Swatches */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#05070d] p-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-slate-300 font-medium text-[11px]">Brand Colors &amp; WCAG Contrast</p>
                  <button
                    type="button"
                    onClick={() => handleApplyDesign(generateComplementaryColors(activeDesign.accent_color))}
                    className="text-[10px] text-cyan-300 hover:underline"
                  >
                    Auto-Complement
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <p className="text-slate-400 mb-1 text-[10px]">Primary</p>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={activeDesign.accent_color}
                        onChange={(e) => handleApplyDesign({ accent_color: e.target.value })}
                        className="h-6 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                      />
                      <span className="font-mono text-[9px] text-slate-300">{activeDesign.accent_color}</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-slate-400 mb-1 text-[10px]">Secondary</p>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={activeDesign.secondary_color}
                        onChange={(e) => handleApplyDesign({ secondary_color: e.target.value })}
                        className="h-6 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                      />
                      <span className="font-mono text-[9px] text-slate-300">{activeDesign.secondary_color}</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-slate-400 mb-1 text-[10px]">Highlight</p>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={activeDesign.highlight_color}
                        onChange={(e) => handleApplyDesign({ highlight_color: e.target.value })}
                        className="h-6 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                      />
                      <span className="font-mono text-[9px] text-slate-300">{activeDesign.highlight_color}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {NAMED_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.name}
                      type="button"
                      title={`${sw.name} (${sw.hex})`}
                      onClick={() => handleApplyDesign({ accent_color: sw.hex })}
                      className={`h-4 w-4 rounded-full border ${
                        activeDesign.accent_color?.toUpperCase() === sw.hex.toUpperCase()
                          ? "border-white scale-110"
                          : "border-white/20"
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
                <p className="text-[10px] text-emerald-300">
                  Contrast Ratio: {getContrastRatio(activeDesign.accent_color, getAccessibleTextColor(activeDesign.accent_color))}:1 (WCAG adaptive)
                </p>
                <div className="pt-1">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Glass Transparency</span>
                    <span>{activeDesign.glass_opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeDesign.glass_opacity}
                    onChange={(e) => handleApplyDesign({ glass_opacity: Number(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </div>
              </div>

              {/* Layout Architecture */}
              <div>
                <p className="text-slate-400 mb-1.5 font-medium">Layout Architecture</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "sidebar-dashboard", label: "Sidebar" },
                    { id: "topnav-saas", label: "TopNav" },
                    { id: "bento-grid", label: "Bento" },
                  ].map((l) => (
                    <button
                      key={l.id}
                      onClick={() => handleApplyDesign({ layout: l.id })}
                      className={`rounded-lg border py-1.5 text-[11px] font-medium transition ${
                        activeDesign.layout === l.id
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Card Surface Style */}
              <div>
                <p className="text-slate-400 mb-1.5 font-medium">Card Surface Style</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: "glassmorphism", label: "Glassmorphism" },
                    { id: "neumorphic-glow", label: "Neon Glow" },
                    { id: "solid", label: "Solid Matte" },
                    { id: "minimal-border", label: "Minimal Flat" },
                  ].map((cs) => (
                    <button
                      key={cs.id}
                      onClick={() => handleApplyDesign({ card_style: cs.id })}
                      className={`rounded-lg border py-1.5 text-[11px] transition ${
                        activeDesign.card_style === cs.id
                          ? "border-violet-400 bg-violet-500/20 text-violet-200"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {cs.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Typography, Scale, Buttons, Radius, Density, Shadows, Background */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-slate-400 mb-1 font-medium">Typography</p>
                  <select
                    value={activeDesign.font}
                    onChange={(e) => handleApplyDesign({ font: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-[11px] text-white"
                  >
                    <option value="Inter">Inter Sans</option>
                    <option value="Space Grotesk">Space Grotesk</option>
                    <option value="Poppins">Poppins Modern</option>
                    <option value="JetBrains Mono">Tech Mono</option>
                    <option value="Georgia">Editorial Serif</option>
                  </select>
                </div>
                <div>
                  <p className="text-slate-400 mb-1 font-medium">Text Scale</p>
                  <select
                    value={activeDesign.font_scale}
                    onChange={(e) => handleApplyDesign({ font_scale: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-[11px] text-white"
                  >
                    <option value="compact">Compact (13px)</option>
                    <option value="standard">Standard (14px)</option>
                    <option value="large">Large (16px)</option>
                  </select>
                </div>
                <div>
                  <p className="text-slate-400 mb-1 font-medium">Button Style</p>
                  <select
                    value={activeDesign.button_style}
                    onChange={(e) => handleApplyDesign({ button_style: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-[11px] text-white"
                  >
                    <option value="rounded-glow">Rounded Glow</option>
                    <option value="soft-pill">Soft Pill</option>
                    <option value="sharp-tech">Sharp Tech</option>
                  </select>
                </div>
                <div>
                  <p className="text-slate-400 mb-1 font-medium">Corner Radius</p>
                  <select
                    value={activeDesign.border_radius}
                    onChange={(e) => handleApplyDesign({ border_radius: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-[11px] text-white"
                  >
                    <option value="sharp">Sharp (6px)</option>
                    <option value="rounded">Rounded (16px)</option>
                    <option value="pill">Extra Soft (24px)</option>
                  </select>
                </div>
                <div>
                  <p className="text-slate-400 mb-1 font-medium">Spacing Density</p>
                  <select
                    value={activeDesign.density}
                    onChange={(e) => handleApplyDesign({ density: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-[11px] text-white"
                  >
                    <option value="compact">Compact</option>
                    <option value="comfortable">Comfortable</option>
                    <option value="spacious">Spacious</option>
                  </select>
                </div>
                <div>
                  <p className="text-slate-400 mb-1 font-medium">Shadow &amp; Glow</p>
                  <select
                    value={activeDesign.shadow_glow}
                    onChange={(e) => handleApplyDesign({ shadow_glow: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-[#05070d] px-2 py-1.5 text-[11px] text-white"
                  >
                    <option value="none">Flat / None</option>
                    <option value="soft">Soft Elevation</option>
                    <option value="neon-glow">Neon Glow</option>
                  </select>
                </div>
              </div>

              <div>
                <p className="text-slate-400 mb-1 font-medium">Background Effect</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "ambient-orbs", label: "Glow Orbs" },
                    { id: "tech-grid", label: "Tech Grid" },
                    { id: "clean", label: "Clean" },
                  ].map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => handleApplyDesign({ background_effect: bg.id })}
                      className={`rounded-lg border py-1.5 text-[11px] transition ${
                        activeDesign.background_effect === bg.id
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* UI/UX Feature Toggles */}
              <div className="space-y-1.5 pt-1">
                {[
                  { key: "hero_enabled", label: "Hero Welcome Banner", val: activeDesign.hero_enabled },
                  { key: "dark_mode_toggle", label: "Dark / Light Switcher", val: activeDesign.dark_mode_toggle },
                  { key: "animations_enabled", label: "Motion Transitions", val: activeDesign.animations_enabled },
                  { key: "striped_tables", label: "Striped Table Rows", val: activeDesign.striped_tables },
                  { key: "show_role_switcher", label: "Public Role Switcher", val: activeDesign.show_role_switcher },
                ].map((tog) => (
                  <label
                    key={tog.key}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 cursor-pointer"
                  >
                    <span className="text-slate-200">{tog.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(tog.val)}
                      onChange={(e) => handleApplyDesign({ [tog.key]: e.target.checked })}
                      className="accent-violet-500"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
