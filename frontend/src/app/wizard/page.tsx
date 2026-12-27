"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Database,
  FileText,
  FileUp,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic,
  RefreshCw,
  Rocket,
  Shield,
  Sparkles,
  Wand2,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import WorkflowGraph, { WorkflowSpec } from "@/components/WorkflowGraph";
import VoiceInputPanel from "@/components/VoiceInputPanel";
import ScreenshotDropzone, { ScreenshotUploadItem } from "@/components/ScreenshotDropzone";
import ThemeCustomizerStudio, { DesignStudioConfig } from "@/components/ThemeCustomizerStudio";
import { apiFetch } from "@/lib/api";
import { getThemePreset } from "@/lib/themes";
import { useAuthStore } from "@/store/useAuthStore";

const SAMPLE_IDEAS = [
  "Create a student management application where students can register, upload their resumes, track attendance, view marks, receive course recommendations, and download certificates. Faculty should manage attendance and marks. Admins should manage students and departments.",
  "Create an online food ordering application with restaurant browsing, menu items, cart management, order placement, and delivery status tracking.",
  "Build an employee attendance dashboard with check-in/check-out logs, leave requests, manager approvals, and HR reporting.",
];

function WizardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, initialized, hydrate } = useAuthStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [generationMode, setGenerationMode] = useState<"text" | "voice" | "screenshot" | "multimodal">(
    (searchParams.get("mode") as any) || "multimodal"
  );
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Step 1 fields
  const [projectName, setProjectName] = useState("");
  const [prompt, setPrompt] = useState(
    searchParams.get("prompt") || SAMPLE_IDEAS[0]
  );
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [screenshots, setScreenshots] = useState<ScreenshotUploadItem[]>([]);
  const [visionAnalysis, setVisionAnalysis] = useState<any>(null);
  const [frontendStack, setFrontendStack] = useState("Next.js 14 (React + TypeScript + Tailwind CSS)");
  const [backendStack, setBackendStack] = useState("Python FastAPI + SQLAlchemy + Pydantic");
  const [supportingDocText, setSupportingDocText] = useState("");
  const [supportingFileName, setSupportingFileName] = useState("");
  const [appType, setAppType] = useState("Full-Stack Web App");
  const [responsiveWeb, setResponsiveWeb] = useState(true);
  const [databasePref, setDatabasePref] = useState("PostgreSQL");
  const defaultPreset = getThemePreset("accenture-corporate-blue");
  const [designConfig, setDesignConfig] = useState<DesignStudioConfig>({
    theme: defaultPreset.id,
    accent_color: defaultPreset.accent_color,
    secondary_color: defaultPreset.secondary_color,
    highlight_color: defaultPreset.highlight_color,
    font: defaultPreset.font,
    layout: defaultPreset.layout,
    card_style: defaultPreset.card_style,
    button_style: defaultPreset.button_style,
    border_radius: defaultPreset.border_radius,
    density: defaultPreset.density,
    shadow_glow: defaultPreset.shadow_glow,
    glass_opacity: defaultPreset.glass_opacity,
    background_effect: defaultPreset.background_effect,
  });
  const [authRequired, setAuthRequired] = useState(true);
  const [externalApisNeeded, setExternalApisNeeded] = useState(true);

  // Clarification Questions
  const [clarifyQuestions, setClarifyQuestions] = useState<any[]>([]);
  const [clarifyAnswers, setClarifyAnswers] = useState<Record<string, string>>({});

  // Project & Step 2/3 state
  const [projectId, setProjectId] = useState<number | null>(null);
  const [spec, setSpec] = useState<any>(null);
  const [aiMode, setAiMode] = useState<string>("");
  const [blueprint, setBlueprint] = useState<any>(null);
  const [workflow, setWorkflow] = useState<WorkflowSpec | null>(null);
  const [wfValidation, setWfValidation] = useState<any>(null);

  useEffect(() => {
    if (!initialized) hydrate();
  }, [initialized, hydrate]);

  useEffect(() => {
    if (initialized && !user) {
      router.push("/login");
    }
  }, [initialized, user, router]);

  function handleDocUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(txt|md|json|csv)$/i.test(file.name)) {
      setError("Please attach a plain text requirements file (.txt, .md, .json, or .csv).");
      return;
    }
    setError(null);
    setSupportingFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setSupportingDocText(String(reader.result || "").slice(0, 20000));
    };
    reader.readAsText(file);
  }

  async function handleStep1Analyze(skipClarify = false) {
    let workingPrompt = prompt.trim();
    if (generationMode === "voice" && voiceTranscript.trim()) {
      workingPrompt = voiceTranscript.trim();
    } else if (generationMode === "multimodal") {
      const parts = [prompt.trim(), voiceTranscript.trim() ? `Voice Instructions:\n${voiceTranscript.trim()}` : ""].filter(Boolean);
      workingPrompt = parts.join("\n\n");
    }

    if (generationMode === "screenshot" && screenshots.length === 0 && workingPrompt.length < 10) {
      setError("Please upload at least one reference screenshot or enter a description.");
      return;
    }

    setError(null);
    setLoading(true);
    setLoadingMsg("Running Multimodal Analysis & Requirement Extraction...");

    try {
      let localVision = visionAnalysis;
      if ((generationMode === "screenshot" || generationMode === "multimodal") && screenshots.length > 0 && !localVision) {
        setLoadingMsg("Analyzing uploaded reference screenshot(s)...");
        localVision = await apiFetch<any>("/api/multimodal/analyze-screenshot", {
          method: "POST",
          body: JSON.stringify({
            screenshots,
            prompt: workingPrompt,
            app_type: appType,
            design_style: designConfig.theme,
          }),
        });
        setVisionAnalysis(localVision);
      }

      if (!workingPrompt && localVision?.inferred_description) {
        workingPrompt = localVision.inferred_description;
      }

      if (workingPrompt.trim().length < 10) {
        setError("Please describe your application idea in at least 10 characters (via text, voice, or screenshot).");
        setLoading(false);
        return;
      }

      let finalPrompt = workingPrompt.trim();
      if (!skipClarify && clarifyQuestions.length === 0) {
        const clar = await apiFetch<{
          needs_clarification: boolean;
          questions: any[];
          enriched_prompt: string;
        }>("/api/ai/clarify", {
          method: "POST",
          body: JSON.stringify({ prompt: finalPrompt }),
        });
        if (clar.needs_clarification && clar.questions.length > 0) {
          setClarifyQuestions(clar.questions);
          setLoading(false);
          return;
        }
      } else if (Object.keys(clarifyAnswers).length > 0) {
        const clar = await apiFetch<{ enriched_prompt: string }>("/api/ai/clarify", {
          method: "POST",
          body: JSON.stringify({ prompt: finalPrompt, answers: clarifyAnswers }),
        });
        finalPrompt = clar.enriched_prompt;
      }

      setLoadingMsg("Creating project & running Product Planner + UI/UX Architect analysis...");
      let pid = projectId;
      const derivedName =
        projectName.trim() ||
        finalPrompt
          .split(/\s+/)
          .slice(0, 4)
          .join(" ")
          .replace(/[^a-zA-Z0-9\s-]/g, "")
          .trim() ||
        "My AI App";

      const effectiveLayout = localVision?.layout_type || designConfig.layout;
      const effectiveDesignPrefs = {
        ...designConfig,
        theme: localVision?.color_palette?.theme || designConfig.theme,
        accent_color: localVision?.color_palette?.accent_color || designConfig.accent_color,
        secondary_color: localVision?.color_palette?.secondary_color || designConfig.secondary_color,
        layout: effectiveLayout,
        card_style: localVision?.color_palette?.card_style || designConfig.card_style,
        hero_enabled: true,
        dark_mode_toggle: true,
        responsive: responsiveWeb,
      };

      if (!pid) {
        const created = await apiFetch<{ id: number }>("/api/projects", {
          method: "POST",
          body: JSON.stringify({
            project_name: derivedName,
            description: finalPrompt,
            app_type: appType,
            generation_mode: generationMode,
            tech_stack: {
              frontend: frontendStack,
              backend: backendStack,
              database: databasePref,
            },
            database_preference: databasePref,
            external_apis_enabled: externalApisNeeded,
            design_preferences: effectiveDesignPrefs,
            auth_config: { enabled: authRequired, jwt: true },
          }),
        });
        pid = created.id;
        setProjectId(pid);
      }

      const analyzed = await apiFetch<{ specification: any; ai_mode: string }>("/api/ai/analyze", {
        method: "POST",
        body: JSON.stringify({
          project_id: pid,
          prompt: finalPrompt,
          supporting_document_text: supportingDocText || undefined,
          app_type: appType,
          responsive_web: responsiveWeb,
          design_preferences: effectiveDesignPrefs,
          database_preference: databasePref,
          auth_requirements: { enabled: authRequired, jwt: true },
          external_apis_needed: externalApisNeeded,
        }),
      });

      setSpec(analyzed.specification);
      setAiMode(analyzed.ai_mode);
      setStep(2);
    } catch (err: any) {
      setError(err.message || "Failed to analyze requirements");
    } finally {
      setLoading(false);
    }
  }

  async function handleStep2ToPlan() {
    if (!projectId || !spec) return;
    setError(null);
    setLoading(true);
    setLoadingMsg("Designing architecture blueprint & executable workflow...");
    try {
      await apiFetch(`/api/ai/specification/${projectId}`, {
        method: "PUT",
        body: JSON.stringify({ specification: spec }),
      });
      const res = await apiFetch<{ blueprint: any }>("/api/ai/plan", {
        method: "POST",
        body: JSON.stringify({ project_id: projectId, specification: spec }),
      });
      setBlueprint(res.blueprint);
      setWorkflow(res.blueprint.workflow);
      setWfValidation(res.blueprint.workflow_validation);
      setStep(3);
    } catch (err: any) {
      setError(err.message || "Failed to build application plan");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateApp() {
    if (!projectId || !spec) return;
    setError(null);
    setLoading(true);
    setLoadingMsg("Orchestrating 9 Specialized AI Agents (Planner, UI/UX, Architect, DB, Frontend, Backend, QA, Review, Self-Healing)...");
    try {
      await apiFetch("/api/multimodal/generate", {
        method: "POST",
        body: JSON.stringify({
          project_id: projectId,
          project_name: spec.app_name,
          generation_mode: generationMode,
          prompt: prompt.trim(),
          voice_transcript: voiceTranscript.trim() || undefined,
          screenshots,
          app_type: appType,
          tech_stack: {
            frontend: frontendStack,
            backend: backendStack,
            database: databasePref,
          },
          database_preference: databasePref,
          auth_requirements: { enabled: authRequired, jwt: true },
          external_apis_needed: externalApisNeeded,
          specification_override: spec,
          workflow_override: workflow,
        }),
      });
      router.push(`/projects/${projectId}`);
    } catch (err: any) {
      setError(err.message || "Failed to generate application");
      setLoading(false);
    }
  }

  if (!user) return null;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Stepper Header */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-violet-400" />
            AI Application Creation Wizard
          </h1>
          <p className="text-sm text-slate-400">
            Transform your plain-English idea into a validated blueprint and working full-stack application.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {[
            { num: 1, label: "1. Describe Idea" },
            { num: 2, label: "2. Requirements" },
            { num: 3, label: "3. Architecture & Workflow" },
          ].map((s) => (
            <div
              key={s.num}
              className={`rounded-full px-3.5 py-1.5 font-medium border ${step === s.num
                ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                : step > s.num
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-white/10 bg-white/5 text-slate-500"
                }`}
            >
              {step > s.num ? <Check className="inline h-3.5 w-3.5 mr-1" /> : null}
              {s.label}
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading && (
        <div className="mb-6 glass-panel rounded-2xl p-5 flex items-center gap-3 text-sm text-cyan-200">
          <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
          <span>{loadingMsg}</span>
        </div>
      )}

      {/* STEP 1: MULTIMODAL INPUT WORKSPACE */}
      {step === 1 && (
        <div className="glass-panel rounded-2xl p-6 space-y-6">
          {/* Generation Mode Selector */}
          <div>
            <p className="text-xs font-semibold text-slate-300 mb-2">Select Generation Mode</p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { id: "text", label: "Text-to-App", desc: "Describe via plain English", icon: FileText },
                { id: "voice", label: "Voice-to-App", desc: "Speak your requirements", icon: Mic },
                { id: "screenshot", label: "Screenshot-to-App", desc: "Upload UI reference", icon: ImageIcon },
                { id: "multimodal", label: "Multimodal Studio", desc: "Text + Voice + Images", icon: Bot },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGenerationMode(m.id as any)}
                  className={`rounded-xl border p-3 text-left transition ${generationMode === m.id
                    ? "border-cyan-400 bg-gradient-to-br from-violet-600/25 to-cyan-500/20 shadow-lg"
                    : "border-white/10 bg-[#05070d] hover:border-white/25"
                    }`}
                >
                  <m.icon className={`h-4 w-4 ${generationMode === m.id ? "text-cyan-300" : "text-slate-400"}`} />
                  <p className="mt-1.5 text-xs font-bold text-white">{m.label}</p>
                  <p className="text-[10px] text-slate-400">{m.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Application Name (optional — AI can auto-name)
              </label>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g., CampusFlow Student Portal"
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Application Type
              </label>
              <select
                value={appType}
                onChange={(e) => setAppType(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3.5 py-2.5 text-sm text-white"
              >
                <option>Full-Stack Web App</option>
                <option>SaaS Admin & User Portal</option>
                <option>Marketplace / E-Commerce</option>
                <option>Internal Operations Dashboard</option>
              </select>
            </div>
          </div>

          {(generationMode === "voice" || generationMode === "multimodal") && (
            <VoiceInputPanel
              transcript={voiceTranscript}
              onTranscriptChange={setVoiceTranscript}
              onVoiceAnalyzed={(res) => {
                if (res?.clarity?.needs_clarification && res.clarity.questions?.length) {
                  setClarifyQuestions(res.clarity.questions);
                }
              }}
            />
          )}

          {(generationMode === "screenshot" || generationMode === "multimodal") && (
            <ScreenshotDropzone
              screenshots={screenshots}
              onScreenshotsChange={setScreenshots}
              prompt={prompt}
              appType={appType}
              designStyle={designConfig.theme}
              onVisionAnalyzed={(res) => {
                setVisionAnalysis(res);
                setDesignConfig((prev) => ({
                  ...prev,
                  layout: res.layout_type || prev.layout,
                  theme: res.color_palette?.theme || prev.theme,
                  accent_color: res.color_palette?.accent_color || prev.accent_color,
                  secondary_color: res.color_palette?.secondary_color || prev.secondary_color,
                }));
              }}
            />
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-300">
                {generationMode === "screenshot"
                  ? "Additional Textual Requirements (combines with screenshot analysis)"
                  : "Describe Your Application Idea in Plain English"}
              </label>
              <button
                type="button"
                onClick={() => setPrompt(SAMPLE_IDEAS[Math.floor(Math.random() * SAMPLE_IDEAS.length)])}
                className="text-xs text-cyan-300 hover:underline"
              >
                Load Random Example
              </button>
            </div>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe user roles, pages, workflows, data to track, uploads, and rules..."
              className="w-full rounded-xl border border-white/10 bg-[#05070d] p-4 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
            />
          </div>

          {/* Tech Stack Selectors */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Frontend Technology</label>
              <select
                value={frontendStack}
                onChange={(e) => setFrontendStack(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-xs text-white"
              >
                <option>Next.js 14 (React + TypeScript + Tailwind CSS)</option>
                <option>React + TypeScript + Vite SPA</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Backend Technology</label>
              <select
                value={backendStack}
                onChange={(e) => setBackendStack(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-xs text-white"
              >
                <option>Python FastAPI + SQLAlchemy + Pydantic</option>
                <option>Python FastAPI + Async REST + JWT</option>
              </select>
            </div>
          </div>

          {/* Database & Supporting Spec */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Preferred Database</label>
              <select
                value={databasePref}
                onChange={(e) => setDatabasePref(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-xs text-white"
              >
                <option>PostgreSQL</option>
                <option>Supabase PostgreSQL</option>
                <option>MySQL</option>
                <option>SQLite</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Supporting Document (.txt/.md)</label>
              <label className="flex items-center gap-2 rounded-xl border border-dashed border-white/20 bg-[#05070d] px-3 py-2 text-xs text-slate-300 cursor-pointer hover:border-cyan-400">
                <FileUp className="h-4 w-4 text-cyan-400" />
                <span className="truncate">{supportingFileName || "Attach spec file"}</span>
                <input type="file" accept=".txt,.md,.json,.csv" onChange={handleDocUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* 20 Premium UI Themes, Color Intelligence & Live Preview */}
          <ThemeCustomizerStudio
            config={designConfig}
            onChange={setDesignConfig}
            promptContext={prompt || voiceTranscript}
            appTypeContext={appType}
          />

          <div className="flex flex-wrap gap-5 text-xs text-slate-300 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={responsiveWeb} onChange={(e) => setResponsiveWeb(e.target.checked)} className="accent-violet-500" />
              Responsive Web App (Desktop, Tablet & Mobile)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={authRequired} onChange={(e) => setAuthRequired(e.target.checked)} className="accent-violet-500" />
              Include JWT Auth & Role-Based Access
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={externalApisNeeded} onChange={(e) => setExternalApisNeeded(e.target.checked)} className="accent-violet-500" />
              Enable External API Integration Hooks
            </label>
          </div>

          {/* Clarification Questions Panel if triggered */}
          {clarifyQuestions.length > 0 && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 space-y-4">
              <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
                <HelpCircle className="h-4 w-4" />
                <span>AI Clarification Questions — Help us refine your requirements</span>
              </div>
              <div className="space-y-3">
                {clarifyQuestions.map((q) => (
                  <div key={q.id} className="space-y-1.5">
                    <p className="text-xs font-medium text-white">{q.question}</p>
                    <div className="flex flex-wrap gap-2">
                      {q.options.map((opt: string) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setClarifyAnswers({ ...clarifyAnswers, [q.id]: opt })}
                          className={`rounded-lg border px-3 py-1 text-xs transition ${clarifyAnswers[q.id] === opt
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                            : "border-white/15 bg-[#05070d] text-slate-300 hover:border-white/30"
                            }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            {clarifyQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => handleStep1Analyze(true)}
                disabled={loading}
                className="gradient-btn inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
              >
                Continue with Answers <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {clarifyQuestions.length === 0 && (
              <button
                type="button"
                onClick={() => handleStep1Analyze(false)}
                disabled={loading}
                className="gradient-btn inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
              >
                <Wand2 className="h-4 w-4" />
                Analyze Requirements
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: EDITABLE AI REQUIREMENT ANALYSIS */}
      {step === 2 && spec && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold">
                  AI Engine: {aiMode || "Structured Analyzer"}
                </span>
                <h2 className="text-xl font-bold text-white">Review & Edit Application Specification</h2>
              </div>
              <button
                type="button"
                onClick={() => handleStep1Analyze(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-slate-200 hover:bg-white/10"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Regenerate Spec
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Application Name</label>
                <input
                  value={spec.app_name || ""}
                  onChange={(e) => setSpec({ ...spec, app_name: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Target Users (comma separated)</label>
                <input
                  value={(spec.target_users || []).join(", ")}
                  onChange={(e) =>
                    setSpec({
                      ...spec,
                      target_users: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Application Purpose</label>
              <textarea
                rows={2}
                value={spec.purpose || ""}
                onChange={(e) => setSpec({ ...spec, purpose: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#05070d] p-3 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-[#05070d] p-4">
                <h3 className="text-xs font-semibold text-violet-300 uppercase mb-2">User Roles</h3>
                <div className="space-y-2">
                  {(spec.user_roles || []).map((r: any, i: number) => (
                    <div key={i} className="rounded-lg bg-white/5 p-2 text-xs">
                      <p className="font-semibold text-white">{r.label}</p>
                      <p className="text-[11px] text-slate-400">{(r.permissions || []).join(", ")}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#05070d] p-4">
                <h3 className="text-xs font-semibold text-cyan-300 uppercase mb-2">Pages & Navigation</h3>
                <div className="space-y-1.5 text-xs">
                  {(spec.pages || []).map((p: any, i: number) => (
                    <div key={i} className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5">
                      <span className="text-white">{p.name}</span>
                      <span className="font-mono text-[11px] text-cyan-300">{p.route}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#05070d] p-4">
                <h3 className="text-xs font-semibold text-pink-300 uppercase mb-2">Data Entities</h3>
                <div className="space-y-1.5 text-xs">
                  {(spec.data_entities || []).map((e: any, i: number) => (
                    <div key={i} className="rounded bg-white/5 px-2.5 py-1.5">
                      <span className="font-semibold text-white">{e.label}</span>
                      <span className="ml-2 text-[11px] text-slate-400">
                        ({(e.fields || []).length} columns)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Core Features (one per line — editable)
              </label>
              <textarea
                rows={4}
                value={(spec.core_features || []).join("\n")}
                onChange={(e) =>
                  setSpec({
                    ...spec,
                    core_features: e.target.value.split("\n").filter((l) => l.trim()),
                  })
                }
                className="w-full rounded-xl border border-white/10 bg-[#05070d] p-3 text-xs text-slate-200 font-mono"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#05070d] p-4">
                <h3 className="text-xs font-semibold text-emerald-300 uppercase mb-2">Security & Validation Rules</h3>
                <ul className="space-y-1 text-xs text-slate-300">
                  {(spec.security_requirements || []).map((s: string, i: number) => (
                    <li key={i}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#05070d] p-4">
                <h3 className="text-xs font-semibold text-amber-300 uppercase mb-2">Business Rules</h3>
                <ul className="space-y-1 text-xs text-slate-300">
                  {(spec.business_rules || []).map((b: string, i: number) => (
                    <li key={i}>• {b}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Idea
            </button>
            <button
              type="button"
              onClick={handleStep2ToPlan}
              disabled={loading}
              className="gradient-btn inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
            >
              Accept & Design Blueprint <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: APPLICATION PLANNING & WORKFLOW DIAGRAM */}
      {step === 3 && blueprint && workflow && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="glass-panel rounded-2xl p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <Layers className="h-4 w-4" /> Frontend Architecture
              </div>
              <p className="mt-2 text-xs text-slate-200">{blueprint.frontend_architecture.framework}</p>
              <p className="mt-1 text-[11px] text-slate-400">
                {blueprint.frontend_architecture.pages?.length} pages • {blueprint.frontend_architecture.state_management}
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-300">
                <Shield className="h-4 w-4" /> Backend & Auth Flow
              </div>
              <p className="mt-2 text-xs text-slate-200">{blueprint.backend_architecture.framework}</p>
              <p className="mt-1 text-[11px] text-slate-400">{blueprint.backend_architecture.auth_flow}</p>
            </div>
            <div className="glass-panel rounded-2xl p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-pink-300">
                <Database className="h-4 w-4" /> Database & REST APIs
              </div>
              <p className="mt-2 text-xs text-slate-200">
                {blueprint.database_schema?.entities?.length} tables • {blueprint.api_endpoints?.length} endpoints
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Validated relations & OpenAPI 3.1 contract</p>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div>
              <h2 className="text-lg font-bold text-white">Interactive Application Workflow Blueprint</h2>
              <p className="text-xs text-slate-400">
                Drag nodes, click a node to edit its label/action, connect dependencies, or validate the DAG before generation.
              </p>
            </div>
            <WorkflowGraph
              workflow={workflow}
              validationReport={wfValidation}
              editable={true}
              onValidate={async (updated) => {
                try {
                  setWorkflow(updated);
                  const report = await apiFetch("/api/workflow/validate", {
                    method: "POST",
                    body: JSON.stringify({ project_id: projectId, workflow: updated }),
                  });
                  setWfValidation(report);
                } catch (err: any) {
                  setError(err.message || "Workflow validation failed");
                }
              }}
              onSaveWorkflow={async (updated) => {
                try {
                  setWorkflow(updated);
                  const saved = await apiFetch<{ validation_report: any }>(`/api/projects/${projectId}/workflow`, {
                    method: "PUT",
                    body: JSON.stringify({ workflow: updated }),
                  });
                  setWfValidation(saved.validation_report);
                } catch (err: any) {
                  setError(err.message || "Failed to save workflow");
                }
              }}
            />
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" /> Edit Requirements
            </button>
            <button
              type="button"
              onClick={handleGenerateApp}
              disabled={loading}
              className="gradient-btn inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm font-semibold text-white"
            >
              <Rocket className="h-4 w-4" />
              Generate Full-Stack Application
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default function WizardPage() {
  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />
      <Suspense fallback={<div className="p-12 text-center text-slate-400">Loading wizard...</div>}>
        <WizardInner />
      </Suspense>
    </div>
  );
}
