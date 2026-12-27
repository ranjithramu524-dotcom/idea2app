"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";

export default function VerifyEmailPage() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<"idle" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      setStatus("done");
      setMessage(res.message);
    } catch (err: any) {
      setStatus("error");
      setMessage(err.message);
    }
  }

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-panel rounded-2xl p-8">
          <h1 className="text-2xl font-bold text-white">Verify Your Email</h1>
          <p className="mt-1 text-sm text-slate-400">Paste your verification token below.</p>
          <form onSubmit={handleVerify} className="mt-5 space-y-4">
            <input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Verification token"
              className="w-full rounded-xl border border-white/10 bg-[#05070d] px-3 py-2.5 text-sm text-white"
            />
            <button className="gradient-btn w-full rounded-xl py-2.5 text-sm font-semibold text-white">
              Verify Email
            </button>
          </form>
          {status === "done" && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>{message}</span>
              <Link href="/dashboard" className="ml-auto underline">Go to Dashboard</Link>
            </div>
          )}
          {status === "error" && (
            <div className="mt-4 rounded-xl bg-red-500/10 p-3 text-xs text-red-300">{message}</div>
          )}
        </div>
      </div>
    </div>
  );
}
