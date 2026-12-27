"use client";

import React, { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import CommandPalette from "@/components/CommandPalette";
import { useStudioStore } from "@/store/useStudioStore";

export default function StudioChrome() {
  const { initTheme, toasts, dismissToast } = useStudioStore();

  useEffect(() => {
    initTheme();
  }, [initTheme]);

  return (
    <>
      <CommandPalette />
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-xl ${
                t.tone === "success"
                  ? "border-emerald-500/35 bg-emerald-950/90 text-emerald-100"
                  : t.tone === "error"
                    ? "border-red-500/35 bg-red-950/90 text-red-100"
                    : "border-cyan-500/35 bg-[#0b1120]/95 text-slate-100"
              }`}
            >
              <span className="flex items-center gap-2">
                {t.tone === "success" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : t.tone === "error" ? (
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
                ) : (
                  <Info className="h-4 w-4 text-cyan-400 shrink-0" />
                )}
                <span>{t.message}</span>
              </span>
              <button
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
