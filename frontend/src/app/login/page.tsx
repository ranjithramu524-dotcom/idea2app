"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Loader2, Lock, Mail, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import { useAuthStore, UserProfile } from "@/store/useAuthStore";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [serverError, setServerError] = useState<string | null>(null);
  const [googleStatus, setGoogleStatus] = useState<{ configured: boolean; auth_url?: string; message?: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    apiFetch<{ configured: boolean; auth_url?: string; message?: string }>("/api/auth/google/status")
      .then(setGoogleStatus)
      .catch(() => null);
  }, []);

  async function onSubmit(data: LoginForm) {
    setServerError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: UserProfile }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(data),
      });
      setAuth(res.access_token, res.user);
      router.push("/dashboard");
    } catch (err: any) {
      setServerError(err.message || "Login failed");
    }
  }

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />
      <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-16">
        <div className="glass-panel rounded-2xl p-8">
          <div className="flex items-center gap-2 text-violet-300 text-xs font-medium mb-2">
            <Sparkles className="h-4 w-4" />
            <span>Welcome back to Idea2App</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Sign in to your workspace</h1>
          <p className="mt-1 text-sm text-slate-400">
            Access your generated applications, workflows, and preview studio.
          </p>

          {serverError && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  {...register("email")}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2.5 pl-10 pr-3 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">Password</label>
                <Link href="/forgot-password" className="text-xs text-cyan-300 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  {...register("password")}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2.5 pl-10 pr-3 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="gradient-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Sign In
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 border-t border-white/10 pt-5">
            {googleStatus?.configured && googleStatus.auth_url ? (
              <a
                href={googleStatus.auth_url}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition"
              >
                Continue with Google
              </a>
            ) : (
              <p className="text-center text-xs text-slate-500">
                Google OAuth unavailable (configure <code className="text-slate-400">GOOGLE_CLIENT_ID</code> to enable).
              </p>
            )}
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            New to Idea2App?{" "}
            <Link href="/register" className="text-cyan-300 font-medium hover:underline">
              Create your free account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
