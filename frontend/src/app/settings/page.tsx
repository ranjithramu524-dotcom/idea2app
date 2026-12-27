"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Loader2, Save, Shield, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import { useAuthStore, UserProfile } from "@/store/useAuthStore";

export default function SettingsPage() {
  const router = useRouter();
  const { user, initialized, hydrate, setUser } = useAuthStore();

  const [name, setName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [provider, setProvider] = useState("auto");
  const [model, setModel] = useState("gpt-4o-mini");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<{ llm_configured: boolean; mode: string; message: string } | null>(null);

  useEffect(() => {
    if (!initialized) hydrate();
  }, [initialized, hydrate]);

  useEffect(() => {
    if (initialized && !user) router.push("/login");
    if (user) {
      setName(user.name);
      setWorkspaceName(user.workspace_name);
      setProvider(user.preferred_llm_provider);
      setModel(user.preferred_llm_model);
      setBaseUrl(user.llm_base_url || "");
      apiFetch<{ llm_configured: boolean; mode: string; message: string }>("/api/ai/status")
        .then(setAiStatus)
        .catch(() => null);
    }
  }, [initialized, user, router]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const updated = await apiFetch<UserProfile>("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          name,
          workspace_name: workspaceName,
          preferred_llm_provider: provider,
          preferred_llm_model: model,
          llm_base_url: baseUrl || null,
          ...(apiKey.trim() ? { llm_api_key: apiKey.trim() } : {}),
        }),
      });
      setUser(updated);
      setApiKey("");
      setNotice("Workspace & AI provider settings saved.");
      const st = await apiFetch<{ llm_configured: boolean; mode: string; message: string }>("/api/ai/status");
      setAiStatus(st);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    setError(null);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password updated successfully.");
    } catch (err: any) {
      setError(err.message);
    }
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Account & AI Provider Settings</h1>
          <p className="text-sm text-slate-400">
            Configure your personal workspace, security, and optional OpenAI-compatible LLM provider.
          </p>
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>
        )}

        {/* AI Provider Status */}
        {aiStatus && (
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
              <Sparkles className="h-4 w-4" />
              <span>Active AI Engine: {aiStatus.mode}</span>
            </div>
            <p className="mt-1 text-xs text-slate-300">{aiStatus.message}</p>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="glass-panel rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">Profile & LLM Configuration</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Workspace Name</label>
              <input
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">LLM Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
              >
                <option value="auto">Auto (Demo Engine or Env Key)</option>
                <option value="openai">OpenAI / Compatible API</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Model Name</label>
              <input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Custom API Base URL (optional)</label>
              <input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.openai.com/v1"
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                API Key {user.has_llm_key ? "(Encrypted key stored — enter new to replace)" : "(Optional)"}
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2 pl-9 pr-3 text-sm text-white"
                />
              </div>
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="gradient-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Settings
          </button>
        </form>

        <form onSubmit={handleChangePassword} className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-violet-400" />
            <h2 className="text-lg font-semibold text-white">Security & Password</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="rounded-xl border border-white/10 bg-[#05070d] px-3 py-2 text-sm text-white"
            />
          </div>
          <button className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10">
            Update Password
          </button>
        </form>
      </main>
    </div>
  );
}
