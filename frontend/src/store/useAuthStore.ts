"use client";

import { create } from "zustand";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: string;
  is_verified: boolean;
  workspace_name: string;
  oauth_provider?: string | null;
  preferred_llm_provider: string;
  preferred_llm_model: string;
  has_llm_key: boolean;
  llm_base_url?: string | null;
  created_at: string;
}

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  initialized: boolean;
  setAuth: (token: string, user: UserProfile) => void;
  setUser: (user: UserProfile) => void;
  logout: () => Promise<void>;
  hydrate: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  loading: false,
  initialized: false,

  setAuth: (token, user) => {
    setStoredToken(token);
    set({ token, user, initialized: true });
  },

  setUser: (user) => set({ user }),

  logout: async () => {
    try {
      if (getStoredToken()) {
        await apiFetch("/api/auth/logout", { method: "POST" });
      }
    } catch {
      // ignore logout network errors
    }
    setStoredToken(null);
    set({ token: null, user: null, initialized: true });
  },

  hydrate: async () => {
    const token = getStoredToken();
    if (!token) {
      set({ token: null, user: null, initialized: true });
      return;
    }
    set({ loading: true });
    try {
      const user = await apiFetch<UserProfile>("/api/auth/me");
      set({ token, user, loading: false, initialized: true });
    } catch {
      setStoredToken(null);
      set({ token: null, user: null, loading: false, initialized: true });
    }
  },
}));
