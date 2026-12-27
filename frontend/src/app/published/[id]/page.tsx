"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, Lock, Sparkles } from "lucide-react";
import SandboxPreview from "@/components/SandboxPreview";
import { apiFetch } from "@/lib/api";

export default function PublishedWebsitePage() {
  const params = useParams();
  const projectId = Number(params.id);

  const [appData, setAppData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    apiFetch<any>(`/api/published/${projectId}`)
      .then((res) => {
        setAppData(res);
        if (res?.project_name) {
          document.title = `${res.project_name} — Live App`;
        }
      })
      .catch((err) => {
        setError(err.message || "Unable to load published website.");
      })
      .finally(() => setLoading(false));
  }, [projectId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#06080f] flex items-center justify-center text-slate-300">
        <Loader2 className="h-6 w-6 animate-spin text-violet-400 mr-2" />
        Loading published website...
      </div>
    );
  }

  if (error || !appData) {
    return (
      <div className="min-h-screen bg-[#06080f] flex items-center justify-center p-6 text-slate-200">
        <div className="glass-panel max-w-md rounded-2xl p-8 text-center space-y-4">
          <Lock className="mx-auto h-10 w-10 text-amber-400" />
          <h1 className="text-xl font-bold text-white">Application Not Published</h1>
          <p className="text-sm text-slate-400">
            {error || "This application is currently private or not yet published."}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href={`/projects/${projectId}`}
              className="gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Open in Studio
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs text-slate-300 hover:bg-white/10"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      <SandboxPreview
        projectId={projectId}
        uiSpec={appData.ui_spec}
        sandboxData={appData.sandbox_data || {}}
        onSandboxUpdate={(next) => setAppData({ ...appData, sandbox_data: next })}
        standalone={true}
      />

      {/* Subtle floating badge back to Studio */}
      <Link
        href={`/projects/${projectId}`}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/80 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-medium text-slate-200 shadow-xl hover:border-violet-400/60 transition"
      >
        <Sparkles className="h-3 w-3 text-violet-400" />
        <span>Built with Idea2App • Edit in Studio</span>
      </Link>
    </div>
  );
}
