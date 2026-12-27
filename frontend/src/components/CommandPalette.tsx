"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bot,
  Command,
  Cpu,
  FolderKanban,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";
import { useStudioStore } from "@/store/useStudioStore";

interface QuickProject {
  id: number;
  project_name: string;
  status: string;
  generation_mode?: string;
}

export default function CommandPalette() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { commandOpen, setCommandOpen, theme, toggleTheme } = useStudioStore();
  const [query, setQuery] = useState("");
  const [projects, setProjects] = useState<QuickProject[]>([]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      } else if (e.key === "Escape" && commandOpen) {
        setCommandOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandOpen, setCommandOpen]);

  useEffect(() => {
    if (commandOpen && user) {
      apiFetch<QuickProject[]>("/api/projects")
        .then((rows) => setProjects(rows.slice(0, 12)))
        .catch(() => {});
    }
    if (!commandOpen) setQuery("");
  }, [commandOpen, user]);

  const actions = useMemo(() => {
    const base = [
      { id: "nav-dash", label: "Dashboard Overview", group: "Navigation", icon: LayoutDashboard, run: () => router.push("/dashboard") },
      { id: "nav-studio", label: "AI Studio (Multimodal App Generator)", group: "Navigation", icon: Sparkles, run: () => router.push("/wizard?mode=multimodal") },
      { id: "nav-agents", label: "Multi-Agent Control Center", group: "Navigation", icon: Cpu, run: () => router.push("/agents") },
      { id: "nav-twin", label: "Digital Twin Simulation Center", group: "Navigation", icon: Zap, run: () => router.push("/digital-twin") },
      { id: "nav-templates", label: "Saved Application Templates", group: "Navigation", icon: FolderKanban, run: () => router.push("/dashboard?templates=1") },
      { id: "nav-analytics", label: "Studio Analytics", group: "Navigation", icon: Activity, run: () => router.push("/dashboard#analytics") },
      { id: "nav-settings", label: "Account & AI Provider Settings", group: "Navigation", icon: Settings, run: () => router.push("/settings") },
      {
        id: "act-theme",
        label: `Switch Studio Theme to ${theme === "dark" ? "Light Mode" : "Midnight Dark"}`,
        group: "Preferences",
        icon: theme === "dark" ? Sun : Moon,
        run: () => toggleTheme(),
      },
    ];

    const projActions = projects.map((p) => ({
      id: `proj-${p.id}`,
      label: `Open ${p.project_name} (${p.status})`,
      group: "Applications",
      icon: Bot,
      run: () => router.push(`/projects/${p.id}`),
    }));

    const q = query.trim().toLowerCase();
    return [...base, ...projActions].filter((a) => !q || a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q));
  }, [projects, query, router, theme, toggleTheme]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm pt-20 px-4"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#0a0f1d] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
          <Search className="h-4 w-4 text-cyan-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search applications, workspaces, or commands..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            onClick={() => setCommandOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {actions.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-500">No matching commands or applications.</p>
          ) : (
            actions.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  item.run();
                  setCommandOpen(false);
                }}
                className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs text-slate-200 hover:bg-white/[0.06] transition"
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4 text-violet-400 shrink-0" />
                  <span>{item.label}</span>
                </span>
                <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-400">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 bg-black/30 px-4 py-2 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" /> + K to toggle
          </span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
