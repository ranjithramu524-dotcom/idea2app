"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Play,
  Users,
  XCircle,
  Zap,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import SandboxPreview from "@/components/SandboxPreview";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";
import { useStudioStore } from "@/store/useStudioStore";

export default function DigitalTwinCenterPage() {
  const router = useRouter();
  const { user, initialized, hydrate } = useAuthStore();
  const { pushToast } = useStudioStore();

  const [projects, setProjects] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [projectDetail, setProjectDetail] = useState<any>(null);
  const [simulations, setSimulations] = useState<any[]>([]);
  const [scenario, setScenario] = useState(
    "Simulate 100 students logging in and submitting attendance requests."
  );
  const [syntheticUsersCount, setSyntheticUsersCount] = useState(50);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!initialized) hydrate();
  }, [initialized, hydrate]);

  useEffect(() => {
    if (initialized && !user) router.push("/login");
  }, [initialized, user, router]);

  const loadProjects = useCallback(async () => {
    if (!user) return;
    try {
      const list = await apiFetch<any[]>("/api/projects");
      setProjects(list);
      if (list.length > 0) {
        setSelectedId((prev) => prev || list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadSelectedProject = useCallback(async () => {
    if (!user || !selectedId) return;
    try {
      const [detail, sims] = await Promise.all([
        apiFetch<any>(`/api/projects/${selectedId}`),
        apiFetch<any[]>(`/api/projects/${selectedId}/simulations`).catch(() => []),
      ]);
      setProjectDetail(detail);
      setSimulations(sims || []);
    } catch {
      // ignore
    }
  }, [user, selectedId]);

  useEffect(() => {
    if (user) loadProjects();
  }, [user, loadProjects]);

  useEffect(() => {
    if (selectedId) loadSelectedProject();
  }, [selectedId, loadSelectedProject]);

  async function handleRunSimulation() {
    if (!selectedId || !scenario.trim()) return;
    setRunning(true);
    try {
      await apiFetch(`/api/projects/${selectedId}/simulate`, {
        method: "POST",
        body: JSON.stringify({
          scenario: scenario.trim(),
          synthetic_users_count: Number(syntheticUsersCount) || 25,
        }),
      });
      pushToast("Digital Twin simulation completed.", "success");
      await loadSelectedProject();
    } catch (err: any) {
      pushToast(err.message || "Simulation failed.", "error");
    } finally {
      setRunning(false);
    }
  }

  if (!initialized || !user) {
    return (
      <div className="min-h-screen bg-[#06080f] flex items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
      </div>
    );
  }

  const latestSim = simulations[0] || null;
  const uiSpecArt = projectDetail?.artifacts?.find((a: any) => a.artifact_name === "ui_spec.json");
  let parsedUiSpec = null;
  if (uiSpecArt?.artifact_content) {
    try {
      parsedUiSpec = JSON.parse(uiSpecArt.artifact_content);
    } catch {
      parsedUiSpec = null;
    }
  }

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <Zap className="h-3.5 w-3.5" />
              <span>Isolated Synthetic Simulation Center</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Digital Twin Simulation Center
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Simulate user roles, bulk synthetic traffic, API requests, and state transitions before production deployment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {projects.length > 0 && (
              <select
                value={selectedId || ""}
                onChange={(e) => setSelectedId(Number(e.target.value))}
                className="rounded-xl border border-white/10 bg-[#0a0f1d] px-3 py-2 text-xs text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_name} ({p.status})
                  </option>
                ))}
              </select>
            )}
            {selectedId && (
              <Link
                href={`/projects/${selectedId}?tab=twin`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-slate-200 hover:bg-white/10"
              >
                Open in Studio <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {loading ? (
          <div className="h-64 rounded-2xl studio-skeleton" />
        ) : !selectedId ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-xs text-slate-400 space-y-2">
            <p>Create an application first to simulate it inside the Digital Twin sandbox.</p>
            <Link href="/wizard" className="text-cyan-300 hover:underline">Create Application →</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Scenario Runner & Step-by-Step Trace */}
            <div className="lg:col-span-6 space-y-5">
              <div className="glass-panel rounded-2xl p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">Scenario Simulator</h2>
                  <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] text-cyan-200">
                    Synthetic Data Only
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Simulate 100 students logging in and submitting attendance requests.",
                    "Test whether an admin can create a student account, assign courses, and generate a report.",
                    "Simulate invalid login attempts and check the application's response.",
                  ].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setScenario(preset)}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-white text-left"
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={2}
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] p-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-cyan-400" />
                    <span className="text-slate-400">Synthetic users:</span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={syntheticUsersCount}
                      onChange={(e) => setSyntheticUsersCount(Number(e.target.value) || 25)}
                      className="w-20 rounded-lg border border-white/10 bg-[#05070d] px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <button
                    onClick={handleRunSimulation}
                    disabled={running}
                    className="gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    {running ? "Running..." : "Run Digital Twin"}
                  </button>
                </div>
              </div>

              {latestSim && (
                <div className="glass-panel rounded-2xl p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-white flex items-center gap-2">
                      <Activity className="h-4 w-4 text-cyan-400" />
                      Scenario Results #{latestSim.id}
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                        Passed: {latestSim.summary?.passed ?? 0}
                      </span>
                      <span className="rounded bg-red-500/15 px-2 py-0.5 text-[10px] text-red-300">
                        Failed: {latestSim.summary?.failed ?? 0}
                      </span>
                    </div>
                  </div>

                  {/* Step Graph & Expected vs Actual Table */}
                  <div className="space-y-2">
                    {(latestSim.steps || []).map((st: any) => (
                      <div key={st.step_number} className="rounded-xl border border-white/10 bg-[#05070d] p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white flex items-center gap-1.5">
                            {st.status === "passed" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : st.status === "warning" ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-red-400" />
                            )}
                            Step {st.step_number} [{st.actor}]
                          </span>
                          <span className="font-mono text-[10px] text-cyan-300">{st.api_request}</span>
                        </div>
                        <p className="text-[11px] text-slate-300">Action: {st.user_action}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                          <div className="rounded bg-white/[0.03] px-2 py-1 text-slate-400">
                            <strong className="text-slate-200">DB Op:</strong> {st.db_operation}
                          </div>
                          <div className="rounded bg-white/[0.03] px-2 py-1 text-emerald-300">
                            <strong className="text-slate-200">Actual State:</strong> {st.state_delta}
                          </div>
                        </div>
                        {st.root_cause && (
                          <p className="text-[11px] text-amber-300">Failure / Root cause: {st.root_cause}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Interactive Sandbox Twin Preview */}
            <div className="lg:col-span-6 glass-panel rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3 text-xs">
                <span className="font-semibold text-white">Interactive Application Twin (Role Switching &amp; CRUD)</span>
                <span className="text-[11px] text-slate-400">{projectDetail?.project_name}</span>
              </div>
              {parsedUiSpec ? (
                <SandboxPreview
                  projectId={selectedId}
                  uiSpec={parsedUiSpec}
                  sandboxData={projectDetail?.sandbox_data || {}}
                  onSandboxUpdate={(next) => setProjectDetail({ ...projectDetail, sandbox_data: next })}
                />
              ) : (
                <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                  Generate the full-stack application to interact with its live Digital Twin UI.
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
