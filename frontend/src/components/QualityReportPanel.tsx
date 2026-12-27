"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Shield,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";

const STATUS_STYLE: Record<string, { badge: string; icon: any }> = {
  Verified: { badge: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300", icon: CheckCircle2 },
  "Needs Attention": { badge: "border-amber-500/35 bg-amber-500/15 text-amber-300", icon: AlertTriangle },
  Failed: { badge: "border-red-500/35 bg-red-500/15 text-red-300", icon: XCircle },
  "Not Tested": { badge: "border-slate-500/35 bg-slate-500/15 text-slate-300", icon: Clock },
};

export default function QualityReportPanel({
  quality,
  onRunTests,
  onSelfHeal,
  onAddFeature,
  onRefreshQuality,
  busy,
}: {
  quality: any;
  onRunTests: () => void;
  onSelfHeal: () => void;
  onAddFeature: (prompt: string) => void;
  onRefreshQuality: () => void;
  busy?: boolean;
}) {
  if (!quality) {
    return (
      <div className="space-y-3">
        <div className="h-24 rounded-xl studio-skeleton" />
        <div className="h-44 rounded-xl studio-skeleton" />
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-400" />
            AI Quality &amp; Verification Intelligence
          </h2>
          <p className="text-[11px] text-slate-400">
            Real build, TSX/AST, hygiene, security, accessibility, and executed test verification (zero simulated passes).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onRefreshQuality}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className="h-3 w-3" /> Refresh Scan
          </button>
          <button
            onClick={onRunTests}
            disabled={busy}
            className="gradient-btn rounded-lg px-3.5 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Verifying..." : "Run Verification Tests"}
          </button>
          <button
            onClick={onSelfHeal}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-[11px] text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
          >
            <Wrench className="h-3 w-3" /> Self-Heal
          </button>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <p className="text-emerald-300 font-semibold">Health Score</p>
          <p className="mt-1 text-2xl font-bold text-white">{quality.overall_health_score}/100</p>
        </div>
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
          <p className="text-cyan-300 font-semibold">Security Score</p>
          <p className="mt-1 text-2xl font-bold text-white">{quality.security_score}/100</p>
        </div>
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3">
          <p className="text-violet-300 font-semibold">Test Coverage</p>
          <p className="mt-1 text-2xl font-bold text-white">
            {quality.tests_executed ? `${quality.coverage_percent}%` : "Not Tested"}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#05070d] p-3">
          <p className="text-slate-300 font-semibold">Accessibility Issues</p>
          <p className="mt-1 text-2xl font-bold text-white">{quality.accessibility_issues?.length || 0}</p>
        </div>
      </div>

      {/* 8 Genuine Check Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(quality.checks || []).map((chk: any) => {
          const st = STATUS_STYLE[chk.status] || STATUS_STYLE["Not Tested"];
          const Icon = st.icon;
          return (
            <div key={chk.key} className="rounded-xl border border-white/10 bg-[#05070d] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">{chk.label}</span>
                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badge}`}>
                  <Icon className="h-3 w-3" />
                  {chk.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">{chk.detail}</p>
            </div>
          );
        })}
      </div>

      {/* Accessibility Issues */}
      <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 space-y-2">
        <p className="font-bold text-white">Accessibility Audit ({quality.accessibility_issues?.length || 0} findings)</p>
        {quality.accessibility_issues?.length > 0 ? (
          <div className="space-y-1.5">
            {quality.accessibility_issues.map((acc: any, idx: number) => (
              <div key={idx} className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-2.5 text-[11px]">
                <span className="font-semibold text-amber-200">[{acc.severity}] {acc.file}:</span>{" "}
                <span className="text-slate-200">{acc.detail} — {acc.recommendation}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-emerald-300">No missing alt attributes or unlabeled input issues detected in generated UI artifacts.</p>
        )}
      </div>

      {/* Missing Features */}
      {quality.missing_features?.length > 0 && (
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-4 space-y-2">
          <p className="font-bold text-violet-200 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Detected Missing Capabilities
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {quality.missing_features.map((mf: any) => (
              <div key={mf.title} className="rounded-lg bg-[#05070d]/85 p-3 flex flex-col justify-between gap-2">
                <div>
                  <p className="font-semibold text-white">{mf.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{mf.reason}</p>
                </div>
                <button
                  onClick={() => onAddFeature(mf.prompt)}
                  className="self-start rounded-lg border border-violet-500/40 bg-violet-600/25 px-2.5 py-1 text-[10px] text-violet-200 hover:bg-violet-600/45"
                >
                  + Add via AI Editor
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
