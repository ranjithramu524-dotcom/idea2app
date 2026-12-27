"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  Pause,
  RefreshCw,
  RotateCcw,
  Square,
  Terminal,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useStudioStore } from "@/store/useStudioStore";

interface TerminalLogEntry {
  id: string;
  timestamp: string;
  stage: string;
  level: "info" | "success" | "warning" | "error";
  message: string;
  job_id?: number;
  job_status?: string;
}

interface JobRecord {
  id: number;
  job_type: string;
  status: string;
  progress: number;
  current_step: string;
  error_message?: string | null;
  updated_at: string;
}

export default function LiveTerminalPanel({
  projectId,
  onJobActionComplete,
}: {
  projectId: number;
  onJobActionComplete?: () => void;
}) {
  const { pushToast } = useStudioStore();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [logs, setLogs] = useState<TerminalLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyJobId, setBusyJobId] = useState<number | null>(null);
  const [selectedJob, setSelectedJob] = useState<JobRecord | null>(null);
  const [copied, setCopied] = useState(false);

  const loadLogs = useCallback(async () => {
    if (!projectId) return;
    try {
      const data = await apiFetch<{ jobs: JobRecord[]; logs: TerminalLogEntry[] }>(
        `/api/projects/${projectId}/terminal-logs`
      );
      setJobs(data.jobs || []);
      setLogs(data.logs || []);
    } catch {
      // ignore transient polling error
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  async function handleJobAction(jobId: number, action: "pause" | "cancel" | "retry") {
    setBusyJobId(jobId);
    try {
      await apiFetch(`/api/ai/jobs/${jobId}/${action}`, { method: "POST" });
      pushToast(`Job #${jobId} ${action === "retry" ? "re-executed" : action + "d"} cleanly.`, "success");
      await loadLogs();
      if (onJobActionComplete) onJobActionComplete();
    } catch (err: any) {
      pushToast(err.message || `Failed to ${action} job #${jobId}`, "error");
    } finally {
      setBusyJobId(null);
    }
  }

  function handleCopyLogs() {
    const text = logs
      .map((l) => `[${l.timestamp}] [${l.stage}] (${l.level.toUpperCase()}) ${l.message}`)
      .join("\n");
    navigator.clipboard.writeText(text || "No logs recorded yet.");
    setCopied(true);
    pushToast("Copied sanitized engineering logs to clipboard.", "info");
    setTimeout(() => setCopied(false), 1800);
  }

  const latestJob = jobs[0] || null;

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Terminal className="h-4 w-4 text-cyan-400" />
            Live AI Development Terminal
          </h3>
          <p className="text-[11px] text-slate-400">
            Real backend task telemetry, build checks, test execution, and repair events (credentials redacted).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {latestJob && (
            <>
              <button
                onClick={() => handleJobAction(latestJob.id, "pause")}
                disabled={busyJobId !== null || ["completed", "failed", "cancelled"].includes(latestJob.status)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
              >
                <Pause className="h-3 w-3" /> Pause
              </button>
              <button
                onClick={() => handleJobAction(latestJob.id, "cancel")}
                disabled={busyJobId !== null || ["completed", "cancelled"].includes(latestJob.status)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-200 hover:bg-red-500/20 disabled:opacity-40"
              >
                <Square className="h-3 w-3" /> Cancel
              </button>
              <button
                onClick={() => handleJobAction(latestJob.id, "retry")}
                disabled={busyJobId !== null}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40"
              >
                <RotateCcw className={`h-3 w-3 ${busyJobId === latestJob.id ? "animate-spin" : ""}`} /> Retry Task
              </button>
              <button
                onClick={() => setSelectedJob(selectedJob?.id === latestJob.id ? null : latestJob)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
              >
                <Eye className="h-3 w-3" /> Details
              </button>
            </>
          )}
          <button
            onClick={handleCopyLogs}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            Copy Logs
          </button>
          <button
            onClick={loadLogs}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className="h-3 w-3" /> Refresh
          </button>
        </div>
      </div>

      {/* Selected Job Details Drawer */}
      {selectedJob && (
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-xs space-y-1">
          <div className="flex items-center justify-between font-semibold text-white">
            <span>
              Job #{selectedJob.id} — {selectedJob.job_type}
            </span>
            <span className="uppercase text-[10px] text-cyan-300">
              {selectedJob.status} ({selectedJob.progress}%)
            </span>
          </div>
          <p className="text-[11px] text-slate-300">Current Step: {selectedJob.current_step}</p>
          {selectedJob.error_message && (
            <p className="text-[11px] text-red-300">Error: {selectedJob.error_message}</p>
          )}
          <p className="text-[10px] text-slate-400">
            Updated: {new Date(selectedJob.updated_at).toLocaleString()}
          </p>
        </div>
      )}

      {/* Terminal Stream Window */}
      <div className="rounded-xl border border-white/10 bg-[#04060c] font-mono text-[11px] overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-3.5 py-2 text-[10px] text-slate-400">
          <span>idea2app://studio/project-{projectId}/stream</span>
          <span>{logs.length} event(s)</span>
        </div>

        <div className="max-h-80 overflow-y-auto p-3.5 space-y-1.5">
          {loading ? (
            <div className="space-y-2">
              <div className="h-4 w-3/4 rounded studio-skeleton" />
              <div className="h-4 w-1/2 rounded studio-skeleton" />
            </div>
          ) : logs.length === 0 ? (
            <p className="text-slate-500">No generation, test, or simulation logs recorded for this project yet.</p>
          ) : (
            logs.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-baseline gap-2 leading-relaxed border-b border-white/[0.03] pb-1">
                <span className="text-slate-500 shrink-0">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${
                    entry.level === "error"
                      ? "bg-red-500/15 text-red-300"
                      : entry.level === "warning"
                        ? "bg-amber-500/15 text-amber-300"
                        : entry.level === "success"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-cyan-500/15 text-cyan-300"
                  }`}
                >
                  {entry.stage}
                </span>
                <span className="text-slate-200 break-words">{entry.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
