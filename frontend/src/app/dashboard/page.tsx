"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  FolderKanban,
  Bot,
  FileText,
  Grid,
  History,
  Image as ImageIcon,
  List,
  Loader2,
  Mic,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Workflow,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";

interface ProjectItem {
  id: number;
  project_name: string;
  description: string;
  app_type: string;
  status: string;
  database_preference: string;
  is_template: boolean;
  health_score: number;
  generation_mode?: string;
  tech_stack?: Record<string, string>;
  simulation_status?: string | null;
  quality_score?: number | null;
  agents_count?: number;
  workflow_status?: string | null;
  test_summary?: {
    passed: number;
    failed: number;
    warnings: number;
    coverage_percent: number;
  } | null;
  deployment_status?: string | null;
  deployment_url?: string | null;
  latest_version?: number;
  created_at: string;
  updated_at: string;
}

interface DashboardStats {
  total_applications: number;
  draft_count: number;
  planning_count: number;
  generating_count: number;
  ready_count: number;
  testing_count: number;
  published_count: number;
  failed_count: number;
  saved_templates_count: number;
  total_generations: number;
  total_endpoints_generated: number;
  total_tables_generated: number;
  verified_count: number;
  attention_required_count: number;
  active_jobs_count: number;
  agent_runs_count: number;
  mode_breakdown: Record<string, number>;
  recent_agent_activity: Array<{
    id: number;
    project_id: number;
    project_name: string;
    execution_mode: string;
    status: string;
    agents_count: number;
    quality_score: number;
    completeness_score: number;
    created_at: string;
  }>;
  recent_jobs: Array<{
    id: number;
    project_id: number;
    project_name: string;
    job_type: string;
    status: string;
    progress: number;
    current_step: string;
    created_at: string;
  }>;
  ai_mode: string;
}

const STATUS_BADGE: Record<string, string> = {
  Draft: "border-slate-500/30 bg-slate-500/10 text-slate-300",
  Planning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  Generating: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  "Ready for Preview": "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  Testing: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  Published: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  Failed: "border-red-500/30 bg-red-500/10 text-red-300",
};

const ALL_STATUSES = [
  "All",
  "Draft",
  "Planning",
  "Generating",
  "Ready for Preview",
  "Testing",
  "Published",
  "Failed",
];

export default function DashboardPage() {
  const router = useRouter();
  const { user, initialized, hydrate } = useAuthStore();

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("updated_at");
  const [templatesOnly, setTemplatesOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tp = new URLSearchParams(window.location.search).get("templates");
      if (tp === "1" || tp === "true") {
        setTemplatesOnly(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!initialized) {
      hydrate();
    }
  }, [initialized, hydrate]);

  useEffect(() => {
    if (initialized && !user) {
      router.push("/login");
    }
  }, [initialized, user, router]);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "All") params.set("status", statusFilter);
      if (templatesOnly) params.set("templates_only", "true");
      params.set("sort_by", sortBy);

      const [projList, statsData] = await Promise.all([
        apiFetch<ProjectItem[]>(`/api/projects?${params.toString()}`),
        apiFetch<DashboardStats>("/api/projects/stats/dashboard"),
      ]);
      setProjects(projList);
      setStats(statsData);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to load workspace data.");
    } finally {
      setLoading(false);
    }
  }, [user, search, statusFilter, sortBy, templatesOnly]);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user, fetchData]);

  async function handleDelete(id: number) {
    if (!confirm("Delete this application and all generated artifacts?")) return;
    try {
      await apiFetch(`/api/projects/${id}`, { method: "DELETE" });
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to delete application.");
    }
  }

  async function handleToggleTemplate(p: ProjectItem) {
    try {
      await apiFetch(`/api/projects/${p.id}`, {
        method: "PUT",
        body: JSON.stringify({ is_template: !p.is_template }),
      });
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update template status.");
    }
  }

  if (!initialized || !user) {
    return (
      <div className="min-h-screen bg-[#06080f] flex items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-violet-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {errorMsg && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="underline">Dismiss</button>
          </div>
        )}
        {/* Welcome Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <Cpu className="h-3.5 w-3.5" />
              <span>{stats?.ai_mode || "Loading AI mode..."}</span>
              {!user.is_verified && (
                <Link
                  href="/verify-email"
                  className="ml-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-300 hover:bg-amber-500/20"
                >
                  Verify Email
                </Link>
              )}
            </div>
            <h1 className="mt-1 text-3xl font-bold text-white">
              Welcome back, {user.name.split(" ")[0]}
            </h1>
            <p className="text-sm text-slate-400">
              Workspace: <span className="text-slate-200">{user.workspace_name}</span> • Manage,
              preview, and deploy your AI-built applications.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/settings"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 transition"
            >
              Account Settings
            </Link>
            <Link
              href="/wizard"
              className="gradient-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Create New Application
            </Link>
          </div>
        </div>

        {/* Multimodal Generation Workspace Quick-Launch */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Link
            href="/wizard?mode=text"
            className="group glass-panel flex items-center gap-3 rounded-2xl p-3.5 transition hover:border-violet-500/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 group-hover:bg-violet-500/25">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">Text-to-App</div>
              <div className="truncate text-[11px] text-slate-400">Natural-language studio</div>
            </div>
          </Link>
          <Link
            href="/wizard?mode=voice"
            className="group glass-panel flex items-center gap-3 rounded-2xl p-3.5 transition hover:border-cyan-500/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 group-hover:bg-cyan-500/25">
              <Mic className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">Voice-to-App</div>
              <div className="truncate text-[11px] text-slate-400">Speak &amp; extract workflow</div>
            </div>
          </Link>
          <Link
            href="/wizard?mode=screenshot"
            className="group glass-panel flex items-center gap-3 rounded-2xl p-3.5 transition hover:border-fuchsia-500/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-300 group-hover:bg-fuchsia-500/25">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">Screenshot-to-App</div>
              <div className="truncate text-[11px] text-slate-400">Vision UI reconstruction</div>
            </div>
          </Link>
          <Link
            href="/wizard?mode=multimodal"
            className="group glass-panel flex items-center gap-3 rounded-2xl border-emerald-500/25 p-3.5 transition hover:border-emerald-400/50"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 group-hover:bg-emerald-500/25">
              <Bot className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">Multimodal Studio</div>
              <div className="truncate text-[11px] text-slate-400">9-Agent team + Digital Twin</div>
            </div>
          </Link>
        </div>

        {/* Real Statistics Cards */}
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-5">
          {[
            { label: "Total Applications", value: stats?.total_applications ?? 0, icon: FolderKanban, color: "text-violet-300" },
            { label: "Active Generation Tasks", value: (stats?.active_jobs_count ?? 0) + (stats?.generating_count ?? 0), icon: Clock, color: "text-cyan-300" },
            { label: "Verified Applications", value: stats?.verified_count ?? 0, icon: CheckCircle2, color: "text-emerald-300" },
            { label: "Requiring Attention", value: stats?.attention_required_count ?? 0, icon: AlertTriangle, color: "text-amber-300" },
            { label: "AI Agent Runs", value: stats?.agent_runs_count ?? 0, icon: Cpu, color: "text-pink-300" },
          ].map((stat) => (
            <div key={stat.label} className="glass-panel rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{stat.label}</span>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Filters & Controls */}
        <div id="applications" className="mt-8 flex flex-wrap items-center justify-between gap-3 glass-panel rounded-2xl p-4 scroll-mt-20">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search applications by name or idea..."
              className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2 pl-9 pr-3 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-xs text-slate-200 focus:outline-none"
            >
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  Status: {s}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-xs text-slate-200 focus:outline-none"
            >
              <option value="updated_at">Sort: Last Updated</option>
              <option value="created_at">Sort: Created Date</option>
              <option value="name">Sort: Name</option>
              <option value="health_score">Sort: Health Score</option>
            </select>

            <button
              onClick={() => setTemplatesOnly(!templatesOnly)}
              className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                templatesOnly
                  ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                  : "border-white/10 bg-white/5 text-slate-300"
              }`}
            >
              Templates Only
            </button>

            <div className="flex rounded-xl border border-white/10 bg-[#05070d] p-0.5">
              <button
                onClick={() => setViewMode("grid")}
                className={`rounded-lg p-1.5 ${viewMode === "grid" ? "bg-gradient-to-r from-[#A100FF] to-[#0070AD] text-white" : "text-slate-400"}`}
              >
                <Grid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`rounded-lg p-1.5 ${viewMode === "list" ? "bg-gradient-to-r from-[#A100FF] to-[#0070AD] text-white" : "text-slate-400"}`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Projects Grid / List */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-44 rounded-2xl studio-skeleton" />
                ))}
              </div>
            ) : projects.length === 0 ? (
              <div className="glass-panel rounded-2xl p-12 text-center">
                <Sparkles className="mx-auto h-10 w-10 text-violet-400" />
                <h2 className="mt-3 text-lg font-semibold text-white">No applications found</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Start the AI Creation Wizard to turn a plain-English idea into a full-stack app.
                </p>
                <Link
                  href="/wizard"
                  className="mt-5 inline-flex items-center gap-2 gradient-btn rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Create First Application
                </Link>
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            STATUS_BADGE[p.status] || STATUS_BADGE.Draft
                          }`}
                        >
                          {p.status}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleToggleTemplate(p)}
                            title={p.is_template ? "Saved as template" : "Save as template"}
                            className={`rounded-lg p-1.5 transition ${
                              p.is_template ? "text-cyan-300 bg-cyan-500/15" : "text-slate-500 hover:text-slate-300"
                            }`}
                          >
                            <Bookmark className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(p.id)}
                            title="Delete project"
                            className="rounded-lg p-1.5 text-slate-500 hover:text-red-400 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <h3 className="mt-3 text-lg font-semibold text-white truncate">{p.project_name}</h3>
                      <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">{p.description}</p>

                      {/* Engineering Telemetry Row: Mode, Agents, Quality, Twin, WF, Tests, Version, Deploy */}
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                        <span className="rounded-md border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 text-violet-200 capitalize">
                          {p.generation_mode || "text"}
                        </span>
                        <span className="rounded-md border border-white/10 bg-[#05070d] px-2 py-0.5 text-slate-300">
                          Agents: <strong className="text-cyan-300">{p.agents_count ?? 0}</strong>
                        </span>
                        {p.quality_score != null && (
                          <span className="rounded-md border border-white/10 bg-[#05070d] px-2 py-0.5 text-slate-300">
                            Quality: <strong className="text-emerald-300">{p.quality_score}%</strong>
                          </span>
                        )}
                        <span className="rounded-md border border-white/10 bg-[#05070d] px-2 py-0.5 text-slate-300">
                          Twin: <strong className={p.simulation_status === "passed" ? "text-emerald-300" : p.simulation_status === "failed" || p.simulation_status === "warnings" ? "text-amber-300" : "text-slate-400"}>{p.simulation_status || "not run"}</strong>
                        </span>
                        <span className="rounded-md border border-white/10 bg-[#05070d] px-2 py-0.5 text-slate-300">
                          WF: <strong className={p.workflow_status === "valid" ? "text-emerald-300" : "text-amber-300"}>{p.workflow_status || "pending"}</strong>
                        </span>
                        <span className="rounded-md border border-white/10 bg-[#05070d] px-2 py-0.5 text-slate-300">
                          Tests:{" "}
                          {p.test_summary ? (
                            <strong className={p.test_summary.failed === 0 ? "text-emerald-300" : "text-red-300"}>
                              {p.test_summary.passed}/{p.test_summary.passed + p.test_summary.failed + p.test_summary.warnings} ({p.test_summary.coverage_percent}%)
                            </strong>
                          ) : (
                            <span className="text-slate-500">not run</span>
                          )}
                        </span>
                        <span className="rounded-md border border-white/10 bg-[#05070d] px-2 py-0.5 text-cyan-300">
                          v{p.latest_version || 0}
                        </span>
                        <span className="rounded-md border border-white/10 bg-[#05070d] px-2 py-0.5 text-slate-300">
                          Deploy: <strong className={p.deployment_status === "live" ? "text-emerald-300" : "text-slate-400"}>{p.deployment_status || "none"}</strong>
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                        <span>
                          Stack: {p.tech_stack?.frontend || "Next.js"} + {p.tech_stack?.backend || "FastAPI"}
                        </span>
                        <span>
                          Updated {new Date(p.updated_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3 text-slate-400">
                        <span>{p.database_preference}</span>
                        <span className="text-emerald-300 font-medium">Health: {p.health_score}%</span>
                      </div>
                      <div className="flex items-center gap-3">
                        {p.status === "Published" && (
                          <Link
                            href={`/published/${p.id}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-emerald-200"
                          >
                            Live Site <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                        <Link
                          href={`/projects/${p.id}`}
                          className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-cyan-200"
                        >
                          Open Studio <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="glass-panel rounded-2xl overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 text-xs text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Application</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Workflow / Tests</th>
                      <th className="px-4 py-3">Health</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((p) => (
                      <tr key={p.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                        <td className="px-4 py-3">
                          <p className="font-medium text-white">
                            {p.project_name}{" "}
                            <span className="ml-1 text-[10px] text-cyan-300">v{p.latest_version || 0}</span>
                            <span className="ml-1.5 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-200 capitalize">
                              {p.generation_mode || "text"}
                            </span>
                          </p>
                          <p className="text-xs text-slate-400 truncate max-w-xs">{p.description}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] ${STATUS_BADGE[p.status] || STATUS_BADGE.Draft}`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-300">
                          <div>
                            WF: <span className="text-cyan-300">{p.workflow_status || "pending"}</span>
                            {" · "}Agents: <span className="text-violet-300">{p.agents_count ?? 0}</span>
                            {" · "}Twin: <span className="text-emerald-300">{p.simulation_status || "not run"}</span>
                          </div>
                          <div>
                            Tests:{" "}
                            {p.test_summary ? (
                              <span className={p.test_summary.failed === 0 ? "text-emerald-300" : "text-red-300"}>
                                {p.test_summary.passed} passed / {p.test_summary.failed} failed
                              </span>
                            ) : (
                              "not run"
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-emerald-300">
                          {p.health_score}%{p.quality_score != null ? ` (Q: ${p.quality_score}%)` : ""}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <Link href={`/projects/${p.id}`} className="text-xs text-cyan-300 hover:underline">
                            Open Studio
                          </Link>
                          <button onClick={() => handleDelete(p.id)} className="text-xs text-red-400 hover:underline">
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right Column: AI Generation History & Usage */}
          <div className="lg:col-span-4 space-y-6">
            <div className="glass-panel rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <History className="h-4 w-4 text-violet-400" />
                <span>AI Generation History</span>
              </div>
              {stats?.recent_jobs && stats.recent_jobs.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {stats.recent_jobs.map((job) => (
                    <Link
                      key={job.id}
                      href={`/projects/${job.project_id}`}
                      className="block rounded-xl border border-white/10 bg-[#05070d] p-3 hover:border-violet-500/40 transition"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200 truncate">{job.project_name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            job.status === "completed"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : job.status === "failed"
                                ? "bg-red-500/15 text-red-300"
                                : "bg-violet-500/15 text-violet-300"
                          }`}
                        >
                          {job.status} ({job.progress}%)
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{job.current_step}</p>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-xs text-slate-400">No generation jobs recorded yet.</p>
              )}
            </div>

            <div id="analytics" className="glass-panel rounded-2xl p-5 scroll-mt-20 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Activity className="h-4 w-4 text-cyan-400" />
                  <span>Studio Analytics &amp; AI Activity</span>
                </div>
                <Link href="/agents" className="text-[11px] text-cyan-300 hover:underline">
                  Agent Workspace →
                </Link>
              </div>

              {/* Genuine Generation Mode Breakdown */}
              <div className="space-y-2 text-xs">
                <p className="text-[11px] text-slate-400">Generation Mode Distribution</p>
                {["text", "voice", "screenshot", "multimodal"].map((mode) => {
                  const count = stats?.mode_breakdown?.[mode] ?? 0;
                  const total = Math.max(1, stats?.total_applications ?? 1);
                  const pct = Math.round((count / total) * 100);
                  return (
                    <div key={mode} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="capitalize text-slate-300">{mode}</span>
                        <span className="text-slate-400">{count} ({pct}%)</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#A100FF] to-[#0070AD]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Genuine AI Agent Activity */}
              {stats?.recent_agent_activity && stats.recent_agent_activity.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10 text-xs">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5 text-violet-400" /> Recent AI Agent Activity
                  </p>
                  {stats.recent_agent_activity.slice(0, 3).map((act) => (
                    <Link
                      key={act.id}
                      href={`/projects/${act.project_id}?tab=agents`}
                      className="flex items-center justify-between rounded-lg bg-[#05070d] px-2.5 py-2 text-[11px] hover:border-cyan-500/30 border border-white/5"
                    >
                      <span className="truncate text-slate-200 max-w-[140px]">{act.project_name}</span>
                      <span className="text-cyan-300">{act.agents_count} agents · Q {act.quality_score}%</span>
                    </Link>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Average App Health</span>
                  <span className="font-semibold text-emerald-300">
                    {projects.length > 0
                      ? `${Math.round(projects.reduce((acc, p) => acc + (p.health_score || 0), 0) / projects.length)}%`
                      : "N/A"}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Total AI Builds Run</span>
                  <span className="font-semibold text-white">{stats?.total_generations ?? 0}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>REST Endpoints Synthesized</span>
                  <span className="font-semibold text-cyan-300">{stats?.total_endpoints_generated ?? 0}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Database Tables Designed</span>
                  <span className="font-semibold text-violet-300">{stats?.total_tables_generated ?? 0}</span>
                </div>
              </div>
              <Link
                href="/wizard?mode=multimodal"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 py-2 text-xs font-medium text-violet-200 hover:bg-violet-500/20 transition"
              >
                <Workflow className="h-3.5 w-3.5" /> Launch AI Studio Wizard
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
