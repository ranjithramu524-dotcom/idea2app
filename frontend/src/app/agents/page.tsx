"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  Layers,
  Loader2,
  Palette,
  Play,
  Shield,
  Wrench,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import LiveTerminalPanel from "@/components/LiveTerminalPanel";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";
import { useStudioStore } from "@/store/useStudioStore";

const AGENT_DEFINITIONS = [
  { key: "product_planner", name: "Product Planner Agent", role: "Extract user roles, core modules, requirements & acceptance criteria", icon: Layers },
  { key: "ui_ux_architect", name: "UI/UX Designer Agent", role: "Craft responsive page layouts, tokens, colors & component hierarchy", icon: Palette },
  { key: "software_architect", name: "Software Architect Agent", role: "Select tech stack, design system layers, API contracts & DAG", icon: Cpu },
  { key: "database_architect", name: "Database Architect Agent", role: "Model relational tables, foreign keys, indexes & SQL migrations", icon: Database },
  { key: "frontend_developer", name: "Frontend Developer Agent", role: "Synthesize Next.js pages, forms, CRUD tables & controlled UI", icon: Code2 },
  { key: "backend_developer", name: "Backend Developer Agent", role: "Generate FastAPI routes, Pydantic schemas, auth & business logic", icon: Bot },
  { key: "qa_testing", name: "QA Testing Agent", role: "Verify requirement coverage, workflow DAG, forms, auth & AST", icon: CheckCircle2 },
  { key: "code_review", name: "Code Review Agent", role: "Inspect maintainability, duplication & static security posture", icon: Shield },
  { key: "self_healing", name: "Self-Healing Agent", role: "Diagnose build/test errors and apply bounded deterministic repairs", icon: Wrench },
];

const PIPELINE_STAGES = [
  "Requirements",
  "Planner",
  "Architect",
  "Designer",
  "Developers",
  "QA",
  "Code Review",
  "Final Preview",
];

type AgentStatusLabel = "Idle" | "Planning" | "Working" | "Waiting" | "Completed" | "Failed";

function mapAgentState(rawStatus?: string, running?: boolean): AgentStatusLabel {
  if (running) return "Working";
  if (!rawStatus) return "Idle";
  const l = rawStatus.toLowerCase();
  if (l === "completed" || l === "passed" || l === "skipped") return "Completed";
  if (l === "failed" || l === "error") return "Failed";
  if (l === "planning") return "Planning";
  if (l === "waiting" || l === "queued") return "Waiting";
  return "Completed";
}

export default function AgentWorkspacePage() {
  const router = useRouter();
  const { user, initialized, hydrate } = useAuthStore();
  const { pushToast } = useStudioStore();

  const [data, setData] = useState<any>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);

  useEffect(() => {
    if (!initialized) hydrate();
  }, [initialized, hydrate]);

  useEffect(() => {
    if (initialized && !user) router.push("/login");
  }, [initialized, user, router]);

  const loadWorkspace = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<any>("/api/workspace/agents");
      setData(res);
      setSelectedProjectId((prev) => {
        if (prev && res.projects?.some((p: any) => p.id === prev)) return prev;
        return res.agent_runs?.[0]?.project_id || res.projects?.[0]?.id || null;
      });
    } catch (err: any) {
      pushToast(err.message || "Failed to load agent workspace.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, pushToast]);

  useEffect(() => {
    if (user) loadWorkspace();
  }, [user, loadWorkspace]);

  async function handleRunPipeline() {
    if (!selectedProjectId) return;
    setExecuting(true);
    try {
      const proj = await apiFetch<any>(`/api/projects/${selectedProjectId}`);
      await apiFetch("/api/multimodal/generate", {
        method: "POST",
        body: JSON.stringify({
          project_id: selectedProjectId,
          generation_mode: proj.generation_mode || "multimodal",
          prompt: proj.description,
          specification_override: proj.specification,
          workflow_override: proj.workflow,
        }),
      });
      pushToast("9-Agent pipeline executed and persisted cleanly.", "success");
      await loadWorkspace();
    } catch (err: any) {
      pushToast(err.message || "Multi-agent run failed.", "error");
    } finally {
      setExecuting(false);
    }
  }

  if (!initialized || !user) {
    return (
      <div className="min-h-screen bg-[#06080f] flex items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-violet-400" />
      </div>
    );
  }

  const projects = data?.projects || [];
  const projectRuns = (data?.agent_runs || []).filter((r: any) => r.project_id === selectedProjectId);
  const latestRun = projectRuns[0] || null;
  const latestAgents: any[] = latestRun?.agents || [];

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <Cpu className="h-3.5 w-3.5" />
              <span>Multi-Agent Control Center</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Autonomous AI Engineering Agents
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Real backend agent execution state, collaboration pipeline, code review scorecards, and live job terminal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {projects.length > 0 && (
              <select
                value={selectedProjectId || ""}
                onChange={(e) => setSelectedProjectId(Number(e.target.value))}
                className="rounded-xl border border-white/10 bg-[#0a0f1d] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                {projects.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.project_name} ({p.status})
                  </option>
                ))}
              </select>
            )}

            {selectedProjectId && (
              <>
                <Link
                  href={`/projects/${selectedProjectId}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-slate-200 hover:bg-white/10"
                >
                  Open Project Studio <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  onClick={handleRunPipeline}
                  disabled={executing}
                  className="gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {executing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  {executing ? "Running 9 Agents..." : "Execute 9-Agent Pipeline"}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Visual Collaboration Pipeline */}
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3 text-xs">
            <span className="font-semibold text-white">Collaboration Execution Pipeline</span>
            {latestRun && (
              <span className="text-[11px] text-emerald-300">
                Quality {latestRun.quality_score}% · Completeness {latestRun.completeness_score}%
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {PIPELINE_STAGES.map((stage, i) => {
              const stageDone = Boolean(latestRun) && !executing;
              return (
                <React.Fragment key={stage}>
                  <div
                    className={`rounded-xl border px-3 py-1.5 font-medium transition ${
                      executing
                        ? "border-violet-500/40 bg-violet-500/15 text-violet-200"
                        : stageDone
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                          : "border-white/10 bg-[#05070d] text-slate-400"
                    }`}
                  >
                    {stage}
                  </div>
                  {i < PIPELINE_STAGES.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* 9 Interactive Agent Cards */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-36 rounded-2xl studio-skeleton" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {AGENT_DEFINITIONS.map((def, idx) => {
              const match =
                latestAgents.find(
                  (a) =>
                    (a.agent_id || "").includes(def.key) ||
                    (a.name || "").toLowerCase().includes(def.name.split(" ")[0].toLowerCase())
                ) || latestAgents[idx];
              const stateLabel = mapAgentState(match?.status, executing);
              const progressPct =
                stateLabel === "Completed"
                  ? 100
                  : stateLabel === "Working"
                    ? 65
                    : stateLabel === "Failed"
                      ? 100
                      : 0;
              const Icon = def.icon;

              return (
                <div key={def.key} className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <h2 className="text-xs font-bold text-white">{def.name}</h2>
                          <p className="text-[11px] text-slate-400">{def.role}</p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                          stateLabel === "Completed"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : stateLabel === "Working"
                              ? "bg-cyan-500/15 text-cyan-300"
                              : stateLabel === "Failed"
                                ? "bg-red-500/15 text-red-300"
                                : "bg-slate-500/15 text-slate-400"
                        }`}
                      >
                        {stateLabel}
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          stateLabel === "Failed"
                            ? "bg-red-500"
                            : stateLabel === "Completed"
                              ? "bg-emerald-400"
                              : "bg-cyan-400"
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="rounded-lg bg-[#05070d] p-2.5 text-[11px] text-slate-300 min-h-[54px]">
                      {executing ? (
                        <span className="text-cyan-300">Executing task for selected project...</span>
                      ) : match?.summary ? (
                        <span>{match.summary}</span>
                      ) : (
                        <span className="text-slate-500">Idle — waiting for pipeline run on selected application.</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-white/5">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {match?.duration_ms != null ? `${match.duration_ms} ms` : "Not run"}
                    </span>
                    <span>
                      History: {projectRuns.length} run(s)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Live AI Development Terminal */}
        {selectedProjectId ? (
          <div className="glass-panel rounded-2xl p-5">
            <LiveTerminalPanel projectId={selectedProjectId} onJobActionComplete={loadWorkspace} />
          </div>
        ) : (
          <div className="glass-panel rounded-2xl p-6 text-center text-xs text-slate-400 space-y-2">
            <AlertTriangle className="h-5 w-5 text-amber-400 mx-auto" />
            <p>Create an application in the AI Studio first to stream real execution logs and control generation tasks.</p>
            <Link href="/wizard" className="inline-block text-cyan-300 hover:underline">
              Launch AI Studio →
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
