"use client";

import { create } from "zustand";

export interface StudioToast {
  id: string;
  message: string;
  tone: "success" | "info" | "error";
}

interface StudioState {
  theme: "dark" | "light";
  commandOpen: boolean;
  sidebarCollapsed: boolean;
  toasts: StudioToast[];
  initTheme: () => void;
  setTheme: (theme: "dark" | "light") => void;
  toggleTheme: () => void;
  setCommandOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  pushToast: (message: string, tone?: "success" | "info" | "error") => void;
  dismissToast: (id: string) => void;
}

function applyThemeClass(theme: "dark" | "light") {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "light") {
    root.classList.add("studio-light");
    root.classList.remove("dark");
  } else {
    root.classList.remove("studio-light");
    root.classList.add("dark");
  }
}

export const useStudioStore = create<StudioState>((set, get) => ({
  theme: "dark",
  commandOpen: false,
  sidebarCollapsed: false,
  toasts: [],

  initTheme: () => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("idea2app_studio_theme") as "dark" | "light" | null;
    const chosen = saved === "light" ? "light" : "dark";
    applyThemeClass(chosen);
    set({ theme: chosen });
  },

  setTheme: (theme) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("idea2app_studio_theme", theme);
    }
    applyThemeClass(theme);
    set({ theme });
  },

  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    get().setTheme(next);
  },

  setCommandOpen: (open) => set({ commandOpen: open }),

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  pushToast: (message, tone = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3600);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
