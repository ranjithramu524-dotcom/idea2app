"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuthStore, UserProfile } from "@/store/useAuthStore";

function GoogleCallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { setAuth } = useAuthStore();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const code = params.get("code");
    if (!code) {
      setErr("Missing Google OAuth authorization code.");
      return;
    }
    apiFetch<{ access_token: string; user: UserProfile }>(`/api/auth/google/callback?code=${encodeURIComponent(code)}`, {
      method: "POST",
    })
      .then((res) => {
        setAuth(res.access_token, res.user);
        router.push("/dashboard");
      })
      .catch((e) => setErr(e.message || "Google OAuth failed"));
  }, [params, router, setAuth]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#06080f] text-slate-200">
      {err ? (
        <div className="glass-panel rounded-2xl p-6 text-sm text-red-300">{err}</div>
      ) : (
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
          <span>Completing Google Sign-In...</span>
        </div>
      )}
    </div>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-slate-400">Loading...</div>}>
      <GoogleCallbackInner />
    </Suspense>
  );
}
