"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bookmark,
  Command,
  Cpu,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  User as UserIcon,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useStudioStore } from "@/store/useStudioStore";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, initialized, hydrate, logout } = useAuthStore();
  const { theme, toggleTheme, setCommandOpen } = useStudioStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!initialized) {
      hydrate();
    }
  }, [initialized, hydrate]);

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  const navItems = user
    ? [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, active: pathname === "/dashboard" },
      { label: "AI Studio", href: "/wizard?mode=multimodal", icon: Wand2, active: pathname === "/wizard" },
      { label: "My Applications", href: "/dashboard#applications", icon: FolderKanban, active: false },
      { label: "Agent Workspace", href: "/agents", icon: Cpu, active: pathname === "/agents" },
      { label: "Digital Twin", href: "/digital-twin", icon: Zap, active: pathname === "/digital-twin" },
      { label: "Templates", href: "/dashboard?templates=1", icon: Bookmark, active: false },
      { label: "Analytics", href: "/dashboard#analytics", icon: Activity, active: false },
      { label: "Settings", href: "/settings", icon: Settings, active: pathname === "/settings" },
    ]
    : [];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#06080f]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#A100FF] via-[#5b21b6] to-[#0070AD] shadow-md shadow-[#A100FF]/25">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div className="flex items-center">
              <span className="text-base font-bold tracking-tight text-white">
                Idea<span className="gradient-text">2App</span>
              </span>
              <span className="ml-2 hidden rounded-md border border-[#A100FF]/40 bg-gradient-to-r from-[#A100FF]/15 to-[#0070AD]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-purple-200 xl:inline-block">
                Corporate AI
              </span>
            </div>
          </Link>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-1 text-xs text-slate-300 lg:flex">
          {!user ? (
            <div className="flex items-center gap-5 text-sm">
              <Link href="/#how-it-works" className="hover:text-white transition">How It Works</Link>
              <Link href="/#features" className="hover:text-white transition">Features</Link>
              <Link href="/#examples" className="hover:text-white transition">Examples</Link>
              <Link href="/#pricing" className="hover:text-white transition">Pricing</Link>
              <Link href="/#faq" className="hover:text-white transition">FAQ</Link>
            </div>
          ) : (
            navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition whitespace-nowrap ${
                  item.active
                    ? "bg-gradient-to-r from-[#A100FF]/20 to-[#0070AD]/20 border border-[#A100FF]/35 text-white font-medium"
                    : "hover:bg-white/5 hover:text-white"
                }`}
              >
                <item.icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            ))
          )}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setCommandOpen(true)}
            title="Command Palette (Ctrl+K)"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-white transition"
          >
            <Command className="h-3 w-3 text-cyan-400" />
            <span className="hidden xl:inline">Search</span>
            <kbd className="rounded bg-black/40 px-1 text-[10px] text-slate-400">Ctrl K</kbd>
          </button>

          <button
            onClick={toggleTheme}
            title={`Switch to ${theme === "dark" ? "Light" : "Dark"} Theme`}
            aria-label="Toggle studio theme"
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:border-violet-500/40 hover:text-white transition"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {!user ? (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white transition"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="gradient-btn rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Start Building
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/settings"
                title={user.workspace_name}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-500/40 transition"
              >
                <UserIcon className="h-3.5 w-3.5 text-violet-400" />
                <span className="max-w-[95px] truncate hidden sm:inline">{user.name}</span>
              </Link>
              <button
                onClick={handleLogout}
                title="Logout"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:border-red-500/40 hover:text-red-300 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setMobileOpen((v) => !v)}
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 lg:hidden"
                aria-label="Toggle navigation menu"
              >
                {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Mobile / Tablet Drawer */}
      {user && mobileOpen && (
        <div className="border-t border-white/10 bg-[#06080f] px-4 py-3 grid grid-cols-2 gap-1.5 text-xs lg:hidden">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 ${item.active ? "bg-white/10 text-cyan-300 font-semibold" : "text-slate-300 hover:bg-white/5"
                }`}
            >
              <item.icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
