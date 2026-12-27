"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Check,
  Code2,
  Cpu,
  Database,
  FileCode2,
  GitBranch,
  Globe,
  Layers,
  Lock,
  Play,
  Rocket,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wand2,
  Workflow,
  Zap,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { useAuthStore } from "@/store/useAuthStore";

const EXAMPLE_PROMPTS = [
  {
    title: "Student Management System",
    tag: "Education",
    prompt:
      "Build a student management system where students can register, upload their resumes, track attendance, view marks, and download certificates. Faculty manage attendance and marks. Admins manage departments.",
  },
  {
    title: "Online Food Ordering App",
    tag: "E-Commerce",
    prompt:
      "Create an online food ordering application with restaurant menus, shopping cart, real-time order status tracking, customer accounts, and restaurant kitchen dashboard.",
  },
  {
    title: "Employee Attendance Dashboard",
    tag: "HR & Ops",
    prompt:
      "Build an employee attendance dashboard with daily check-in and check-out logs, leave request approvals, manager team analytics, and HR department filters.",
  },
  {
    title: "AI-Powered Learning Platform",
    tag: "EdTech",
    prompt:
      "Create an AI-powered learning platform where learners enroll in courses, complete interactive lessons, take quizzes, track progress, and instructors publish new modules.",
  },
  {
    title: "Hospital Appointment System",
    tag: "Healthcare",
    prompt:
      "Build a hospital appointment booking system where patients search doctors by specialty, book time slots, view digital prescriptions, and doctors manage schedules.",
  },
];

const DEMO_STAGES = [
  {
    step: "1. Natural Language Idea",
    badge: "Prompt Engine",
    code: `"Create a student management app where students register, upload resumes, track attendance, and view marks."`,
    highlights: ["3 User Roles detected", "5 Entities inferred", "JWT + RBAC Security"],
  },
  {
    step: "2. Executable AI Workflow",
    badge: "DAG Validator",
    code: `Register UI -> Zod Validation -> POST /api/auth/register (bcrypt) -> JWT Guard -> Student Dashboard -> Resume Upload`,
    highlights: ["6/6 Graph Checks Passed", "Zero Circular Dependencies", "All APIs Mapped"],
  },
  {
    step: "3. Database & REST APIs",
    badge: "PostgreSQL + FastAPI",
    code: `CREATE TABLE students (id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id), register_number VARCHAR UNIQUE, resume_url VARCHAR);`,
    highlights: ["PostgreSQL DDL + Alembic", "18 REST Endpoints", "OpenAPI 3.1 Spec"],
  },
  {
    step: "4. Live Interactive Preview",
    badge: "Studio Sandbox",
    code: `Rendered Next.js Dashboard + Searchable Tables + Safe Component Registry + One-Click ZIP Export`,
    highlights: ["Desktop / Tablet / Mobile", "Conversational AI Edits", "Docker Ready"],
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0].prompt);
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);

  function handleGenerateClick() {
    const encoded = encodeURIComponent(prompt.trim());
    if (user) {
      router.push(`/wizard?prompt=${encoded}`);
    } else {
      router.push(`/register?prompt=${encoded}`);
    }
  }

  return (
    <div className="min-h-screen bg-[#06080f] text-slate-100 overflow-x-hidden">
      <Navbar />

      {/* Animated Background Glow — Accenture Corporate AI */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-[440px] w-[440px] rounded-full bg-[#A100FF]/20 blur-[130px] animate-pulse-slow" />
        <div className="absolute top-1/3 right-1/5 h-[420px] w-[420px] rounded-full bg-[#0070AD]/22 blur-[140px] animate-pulse-slow" />
        <div className="absolute inset-0 bg-grid-pattern bg-[size:48px_48px] opacity-35" />
      </div>

      {/* HERO SECTION */}
      <section className="relative mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:pt-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-4xl text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#A100FF]/40 bg-gradient-to-r from-[#A100FF]/15 to-[#0070AD]/15 px-4 py-1.5 text-xs font-medium text-purple-100 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-[#00D4FF]" />
            <span>Accenture Corporate AI • Enterprise Full-Stack Engineering Studio</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl leading-[1.1]">
            Turn Your Ideas Into Real Applications.{" "}
            <span className="gradient-text">Without Writing Code.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base text-slate-300 sm:text-lg leading-relaxed">
            Describe your idea. Let AI design the workflow, build the frontend, generate backend
            APIs, create your database, and bring your application to life.
          </p>

          {/* Large Interactive Prompt Box */}
          <div className="mt-10 glass-panel rounded-2xl p-3 sm:p-4 text-left">
            <div className="flex items-center justify-between px-2 pb-2 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium text-cyan-300">
                <Wand2 className="h-3.5 w-3.5" />
                Describe your application in plain English
              </span>
              <span className="hidden sm:inline">Generates Workflow • DB Schema • FastAPI • Next.js UI</span>
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="e.g., Build a student management system where students register, upload resumes, track attendance..."
              className="w-full resize-none rounded-xl border border-white/10 bg-[#06080f]/80 p-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setPrompt(item.prompt)}
                    className={`rounded-lg border px-2.5 py-1 text-xs transition ${prompt === item.prompt
                      ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
                      : "border-white/10 bg-white/5 text-slate-300 hover:border-violet-400/40 hover:text-white"
                      }`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleGenerateClick}
                className="gradient-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                <Sparkles className="h-4 w-4" />
                Generate My App
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Animated Generation Demo & Live Preview Illustration */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="mt-14 glass-panel rounded-2xl p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full bg-red-400/80" />
              <div className="h-3 w-3 rounded-full bg-amber-400/80" />
              <div className="h-3 w-3 rounded-full bg-emerald-400/80" />
              <span className="ml-3 text-xs font-mono text-slate-400">
                idea2app-studio://live-architecture-pipeline
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {DEMO_STAGES.map((stage, i) => (
                <button
                  key={stage.step}
                  onClick={() => setActiveDemoIdx(i)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeDemoIdx === i
                      ? "bg-gradient-to-r from-[#A100FF] to-[#0070AD] text-white shadow"
                      : "bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  {stage.step}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-300">
                <Play className="h-3 w-3" />
                <span>{DEMO_STAGES[activeDemoIdx].badge}</span>
              </div>
              <h3 className="text-xl font-bold text-white">{DEMO_STAGES[activeDemoIdx].step}</h3>
              <div className="rounded-xl border border-white/10 bg-[#05070d] p-4 font-mono text-xs text-cyan-200 leading-relaxed">
                {DEMO_STAGES[activeDemoIdx].code}
              </div>
              <div className="flex flex-wrap gap-2">
                {DEMO_STAGES[activeDemoIdx].highlights.map((h) => (
                  <span
                    key={h}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {h}
                  </span>
                ))}
              </div>
            </div>

            {/* Visual Studio Preview Illustration */}
            <div className="lg:col-span-5 rounded-xl border border-[#A100FF]/30 bg-gradient-to-br from-[#0e0a1f]/90 via-slate-900/90 to-[#06182c]/90 p-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5 text-xs text-slate-400">
                <span>Live Preview Studio</span>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                  Health Score: 100/100
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-white/5 p-2.5">
                  <p className="text-[10px] text-slate-400">Workflow</p>
                  <p className="mt-1 text-sm font-bold text-violet-300">12 Nodes</p>
                </div>
                <div className="rounded-lg bg-white/5 p-2.5">
                  <p className="text-[10px] text-slate-400">PostgreSQL</p>
                  <p className="mt-1 text-sm font-bold text-cyan-300">5 Tables</p>
                </div>
                <div className="rounded-lg bg-white/5 p-2.5">
                  <p className="text-[10px] text-slate-400">FastAPI</p>
                  <p className="mt-1 text-sm font-bold text-emerald-300">18 Routes</p>
                </div>
              </div>
              <div className="mt-3 rounded-lg border border-white/10 bg-[#05070d] p-3 text-xs space-y-2">
                <div className="flex items-center justify-between text-slate-300">
                  <span>POST /api/auth/register</span>
                  <span className="text-emerald-400">201 OK</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>GET /api/students</span>
                  <span className="text-cyan-400">JWT Guarded</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>POST /api/files/upload</span>
                  <span className="text-violet-400">Validated</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-white">How Idea2App Works</h2>
          <p className="mt-3 text-slate-400">
            Four intelligent stages transform plain-English ideas into complete, exportable software.
          </p>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-4">
          {[
            { icon: Wand2, title: "1. Describe Idea", desc: "Write what your app should do, pick user roles, theme, and attach requirements." },
            { icon: Workflow, title: "2. AI Blueprint & Workflow", desc: "Review structured requirements and edit the visual node-based application workflow." },
            { icon: Layers, title: "3. Full-Stack Synthesis", desc: "AI generates PostgreSQL schema, FastAPI endpoints, and a safe Next.js frontend." },
            { icon: Rocket, title: "4. Preview, Edit & Export", desc: "Test live in the 3-panel Studio, tweak via AI chat, and export a Docker-ready ZIP." },
          ].map((item) => (
            <div key={item.title} className="glass-panel glass-panel-hover rounded-2xl p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 border border-violet-500/30">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-white">Not a Code Snippet Bot — A Real App Studio</h2>
          <p className="mt-3 text-slate-400">
            Every layer of your software stays synchronized through our validated workflow engine.
          </p>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: GitBranch, title: "Idea-to-Workflow Engine", desc: "Visual DAG workflows with dependency, input, auth, and DB entity validation." },
            { icon: Database, title: "AI Database Designer", desc: "Editable ER diagrams, foreign keys, indexes, PostgreSQL DDL, and Alembic migrations." },
            { icon: Terminal, title: "API & Integration Hub", desc: "Auto-generated REST endpoints, OpenAPI 3.1 docs, live API tester, and secret vault." },
            { icon: Bot, title: "Conversational App Editor", desc: "Modify pages, roles, themes, and tables in plain English with version rollback." },
            { icon: ShieldCheck, title: "Sandboxed Preview Runtime", desc: "Safe controlled component registry — zero arbitrary eval on the host server." },
            { icon: Zap, title: "AI Testing & Debugger", desc: "Multi-layer contract & workflow tests with AI root-cause diagnosis and 1-click patches." },
            { icon: Cpu, title: "Health & Missing Features", desc: "Live 0–100 Health Score, dependency matrix, and proactive feature recommendations." },
            { icon: FileCode2, title: "Pro Source Code Export", desc: "Download clean Next.js + FastAPI + Docker Compose + Pytest project ZIP anytime." },
          ].map((f) => (
            <div key={f.title} className="glass-panel glass-panel-hover rounded-2xl p-5">
              <f.icon className="h-6 w-6 text-cyan-400" />
              <h3 className="mt-3 font-semibold text-white">{f.title}</h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* GENERATED APPLICATION EXAMPLES */}
      <section id="examples" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-white">Generated Application Examples</h2>
            <p className="mt-2 text-slate-400">Click any blueprint to launch it directly inside the AI Creation Wizard.</p>
          </div>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {EXAMPLE_PROMPTS.map((ex) => (
            <div key={ex.title} className="glass-panel glass-panel-hover rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <span className="inline-block rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] text-violet-300">
                  {ex.tag}
                </span>
                <h3 className="mt-3 text-lg font-semibold text-white">{ex.title}</h3>
                <p className="mt-2 text-sm text-slate-400 line-clamp-3">{ex.prompt}</p>
              </div>
              <button
                onClick={() => {
                  setPrompt(ex.prompt);
                  const encoded = encodeURIComponent(ex.prompt);
                  router.push(user ? `/wizard?prompt=${encoded}` : `/register?prompt=${encoded}`);
                }}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200"
              >
                Use this idea <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* BENEFITS & TECH STACK */}
      <section className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="glass-panel rounded-2xl p-8">
            <h3 className="text-2xl font-bold text-white">Built for Non-Programmers & Founders</h3>
            <ul className="mt-5 space-y-3 text-sm text-slate-300">
              {[
                "Students launch capstone projects and portfolios in minutes instead of weeks.",
                "Entrepreneurs validate SaaS MVPs with real databases and auth before hiring devs.",
                "Small businesses automate attendance, bookings, and inventory without agency fees.",
                "Developers can export clean Next.js & FastAPI code to extend without vendor lock-in.",
              ].map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 mt-0.5 shrink-0 text-emerald-400" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="glass-panel rounded-2xl p-8">
            <h3 className="text-2xl font-bold text-white">Production Technology Architecture</h3>
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              {[
                { label: "Frontend", val: "Next.js, React, TypeScript, Tailwind" },
                { label: "Visual Studio", val: "React Flow, Monaco Editor, Framer Motion" },
                { label: "Backend", val: "Python FastAPI, Pydantic, SQLAlchemy" },
                { label: "Database", val: "PostgreSQL + Alembic Migrations + Redis" },
                { label: "Security", val: "JWT Auth, bcrypt, RBAC, XSS/SQLi Guards" },
                { label: "Deployment", val: "Docker Compose, Vercel, Render / Railway" },
              ].map((t) => (
                <div key={t.label} className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                  <p className="font-semibold text-cyan-300">{t.label}</p>
                  <p className="mt-1 text-slate-400">{t.val}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-white">Transparent Pricing</h2>
          <p className="mt-2 text-slate-400">Free forever for students & prototypes. Scale when ready.</p>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              name: "Free Student Tier",
              price: "$0",
              period: "/month",
              desc: "Everything students & makers need to build and export real apps.",
              features: ["Unlimited Demo AI generations", "Interactive Workflow & ER Diagrams", "Live Preview Studio", "Full Source Code ZIP Export"],
              cta: "Start Free",
              highlighted: false,
            },
            {
              name: "Creator Pro",
              price: "$19",
              period: "/month",
              desc: "For entrepreneurs launching production SaaS applications.",
              features: ["Bring Your Own OpenAI / LLM Key", "Unlimited Version Snapshots & Rollbacks", "Automated AI Test & Debug Patches", "One-Click Cloud Deployment Packages"],
              cta: "Launch Pro Studio",
              highlighted: true,
            },
            {
              name: "Team & Campus",
              price: "$49",
              period: "/month",
              desc: "Shared workspaces for startups, agencies, and classrooms.",
              features: ["Shared Project Templates", "Custom External Integrations Vault", "Priority Generation Queue", "Dedicated Support"],
              cta: "Get Team Access",
              highlighted: false,
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl p-7 flex flex-col justify-between ${
                plan.highlighted
                  ? "border-2 border-[#A100FF] bg-gradient-to-b from-[#2b0947]/55 via-[#0a0f1f] to-[#051a2e]/70 shadow-xl shadow-[#A100FF]/20"
                  : "glass-panel"
              }`}
            >
              <div>
                <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-white">{plan.price}</span>
                  <span className="text-sm text-slate-400">{plan.period}</span>
                </div>
                <p className="mt-2 text-sm text-slate-400">{plan.desc}</p>
                <ul className="mt-6 space-y-2.5 text-sm text-slate-300">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-cyan-400 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register"
                className={`mt-8 block rounded-xl py-2.5 text-center text-sm font-semibold transition ${plan.highlighted
                  ? "gradient-btn text-white"
                  : "border border-white/15 bg-white/5 text-white hover:bg-white/10"
                  }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold text-center text-white">Frequently Asked Questions</h2>
        <div className="mt-10 space-y-4">
          {[
            {
              q: "Do I need an OpenAI API key to try Idea2App?",
              a: "No! Idea2App includes a built-in, clearly labeled Demo AI Engine that synthesizes domain-specific workflows, schemas, APIs, and code out of the box. You can optionally plug in your own OpenAI-compatible API key in Account Settings.",
            },
            {
              q: "Can I export the generated code and host it myself?",
              a: "Yes. Every project can be exported as a clean ZIP archive containing the Next.js frontend, FastAPI backend, PostgreSQL DDL, Alembic migrations, pytest tests, and Docker Compose setup.",
            },
            {
              q: "How does Idea2App keep generated applications secure?",
              a: "Idea2App never executes untrusted generated code directly on the main platform server. Previews run through a controlled component registry and isolated sandbox data store, while generated backends enforce JWT auth, bcrypt hashing, and Pydantic validation.",
            },
          ].map((faq) => (
            <div key={faq.q} className="glass-panel rounded-2xl p-6">
              <h3 className="font-semibold text-white">{faq.q}</h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#05070d] py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-400" />
            <span className="font-bold text-white">Idea2App</span>
            <span className="text-xs text-slate-500">© 2026 AI No-Code Studio</span>
          </div>
          <div className="flex items-center gap-6 text-sm text-slate-400">
            <a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-white flex items-center gap-1.5">
              <Code2 className="h-4 w-4" /> GitHub
            </a>
            <Link href="/dashboard" className="hover:text-white flex items-center gap-1.5">
              <Globe className="h-4 w-4" /> Studio Docs
            </Link>
            <a href="mailto:support@idea2app.dev" className="hover:text-white flex items-center gap-1.5">
              <Lock className="h-4 w-4" /> Contact
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
