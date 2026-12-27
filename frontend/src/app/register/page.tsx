"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Briefcase, CheckCircle2, Loader2, Lock, Mail, Sparkles, User } from "lucide-react";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";
import { useAuthStore, UserProfile } from "@/store/useAuthStore";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Valid email address required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  workspace_name: z.string().min(2, "Workspace name required"),
});

type RegisterForm = z.infer<typeof registerSchema>;

function RegisterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillPrompt = searchParams.get("prompt");
  const { setAuth } = useAuthStore();

  const [serverError, setServerError] = useState<string | null>(null);
  const [verifyTokenPreview, setVerifyTokenPreview] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { workspace_name: "Personal Studio" },
  });

  async function onSubmit(data: RegisterForm) {
    setServerError(null);
    try {
      const res = await apiFetch<{
        access_token: string;
        user: UserProfile;
        verification_token_preview?: string;
      }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(data),
      });
      setAuth(res.access_token, res.user);
      if (res.verification_token_preview) {
        setVerifyTokenPreview(res.verification_token_preview);
      } else {
        router.push(prefillPrompt ? `/wizard?prompt=${encodeURIComponent(prefillPrompt)}` : "/dashboard");
      }
    } catch (err: any) {
      setServerError(err.message || "Registration failed");
    }
  }

  async function handleVerifyNow() {
    if (!verifyTokenPreview) return;
    await apiFetch("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token: verifyTokenPreview }),
    });
    setVerified(true);
    setTimeout(() => {
      router.push(prefillPrompt ? `/wizard?prompt=${encodeURIComponent(prefillPrompt)}` : "/dashboard");
    }, 800);
  }

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
      <div className="glass-panel rounded-2xl p-8">
        <div className="flex items-center gap-2 text-cyan-300 text-xs font-medium mb-2">
          <Sparkles className="h-4 w-4" />
          <span>Create Free Student / Founder Workspace</span>
        </div>
        <h1 className="text-2xl font-bold text-white">Start building with Idea2App</h1>
        <p className="mt-1 text-sm text-slate-400">
          Every account includes a personal AI development studio.
        </p>

        {serverError && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            {serverError}
          </div>
        )}

        {verifyTokenPreview ? (
          <div className="mt-6 space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold">
              <CheckCircle2 className="h-5 w-5" />
              <span>Account Created! Verify Email</span>
            </div>
            <p className="text-xs text-slate-300">
              Your verification token is ready below (local dev preview mode). Click verify to activate your account and enter the studio.
            </p>
            <code className="block break-all rounded-lg bg-[#05070d] p-2.5 text-[11px] text-cyan-300">
              {verifyTokenPreview}
            </code>
            <button
              onClick={handleVerifyNow}
              disabled={verified}
              className="gradient-btn w-full rounded-xl py-2.5 text-sm font-semibold text-white"
            >
              {verified ? "Verified! Entering Studio..." : "Verify Email & Continue"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  {...register("name")}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2.5 pl-10 pr-3 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  {...register("email")}
                  placeholder="alex@university.edu"
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2.5 pl-10 pr-3 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Workspace Name</label>
              <div className="relative">
                <Briefcase className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  {...register("workspace_name")}
                  placeholder="Personal Studio"
                  className="w-full rounded-xl border border-white/10 bg-[#05070d] py-2.5 pl-10 pr-3 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              {errors.workspace_name && (
                <p className="mt-1 text-xs text-red-400">{errors.workspace_name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  {...register("password")}
                  placeholder="Minimum 8 characters"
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
              Create Account
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="text-cyan-300 font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100">
      <Navbar />
      <Suspense fallback={<div className="p-12 text-center text-slate-400">Loading...</div>}>
        <RegisterInner />
      </Suspense>
    </div>
  );
}
