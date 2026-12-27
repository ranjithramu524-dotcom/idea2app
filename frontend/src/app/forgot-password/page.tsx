"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, Loader2, Mail } from "lucide-react";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: string; reset_token_preview?: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMsg(res.message);
      if (res.reset_token_preview) {
        setToken(res.reset_token_preview);
      }
      setStep("reset");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      setMsg(res.message);
      setStep("done");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-panel rounded-2xl p-8">
          <h1 className="text-2xl font-bold text-white">Reset Your Password</h1>
          {error && <div className="mt-4 rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300">{error}</div>}
          {msg && <div className="mt-4 rounded-xl bg-cyan-500/10 border border-cyan-500/30 p-3 text-xs text-cyan-200">{msg}</div>}

          {step === "request" && (
            <form onSubmit={handleRequest} className="mt-6 space-y-4">
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your account email"
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2.5 pl-10 pr-3 text-sm text-white"
                />
              </div>
              <button disabled={loading} className="gradient-btn w-full rounded-xl py-2.5 text-sm font-semibold text-white flex items-center justify-center gap-2">
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Generate Reset Token
              </button>
            </form>
          )}

          {step === "reset" && (
            <form onSubmit={handleReset} className="mt-6 space-y-4">
              <input
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2.5 text-sm text-white"
              />
              <div className="relative">
                <KeyRound className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2.5 pl-10 pr-3 text-sm text-white"
                />
              </div>
              <button disabled={loading} className="gradient-btn w-full rounded-xl py-2.5 text-sm font-semibold text-white">
                Reset Password
              </button>
            </form>
          )}

          {step === "done" && (
            <Link href="/login" className="mt-6 block gradient-btn rounded-xl py-2.5 text-center text-sm font-semibold text-white">
              Return to Sign In
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
