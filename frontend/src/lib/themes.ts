export interface NamedColorSwatch {
  name: string;
  hex: string;
}

export const NAMED_COLOR_SWATCHES: NamedColorSwatch[] = [
  { name: "Accenture Blue", hex: "#A100FF" },
  { name: "Corporate Blue", hex: "#0070AD" },
  { name: "Electric Cyan", hex: "#00D4FF" },
  { name: "Royal Purple", hex: "#7C3AED" },
  { name: "Crimson Red", hex: "#DC143C" },
  { name: "Emerald Green", hex: "#10B981" },
  { name: "Premium Gold", hex: "#F59E0B" },
  { name: "Rose Pink", hex: "#F472B6" },
  { name: "Neon Lime", hex: "#A3E635" },
  { name: "Deep Ocean Blue", hex: "#0F4C81" },
  { name: "Arctic Silver", hex: "#C0C7D1" },
  { name: "Matte Black", hex: "#121212" },
  { name: "Pure White", hex: "#FFFFFF" },
];

export interface ThemePresetDefinition {
  id: string;
  name: string;
  category: string;
  isLight: boolean;
  accent_color: string;
  secondary_color: string;
  highlight_color: string;
  bg: string;
  sidebarBg: string;
  cardBg: string;
  text: string;
  muted: string;
  border: string;
  orbA: string;
  orbB: string;
  successAccent?: string;
  font: string;
  layout: "sidebar-dashboard" | "topnav-saas" | "bento-grid";
  card_style: "glassmorphism" | "neumorphic-glow" | "solid" | "minimal-border";
  button_style: "rounded-glow" | "soft-pill" | "sharp-tech";
  border_radius: "sharp" | "rounded" | "pill";
  density: "compact" | "comfortable" | "spacious";
  shadow_glow: "none" | "soft" | "neon-glow";
  glass_opacity: number;
  background_effect: "ambient-orbs" | "tech-grid" | "clean";
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: "accenture-corporate-blue",
    name: "Accenture Corporate Blue",
    category: "Enterprise",
    isLight: false,
    accent_color: "#A100FF",
    secondary_color: "#0070AD",
    highlight_color: "#00D4FF",
    bg: "#080b14",
    sidebarBg: "#05070e",
    cardBg: "rgba(14, 20, 36, 0.86)",
    text: "#f8fafc",
    muted: "#94a3b8",
    border: "rgba(161, 0, 255, 0.24)",
    orbA: "rgba(161, 0, 255, 0.24)",
    orbB: "rgba(0, 112, 173, 0.20)",
    font: "Inter",
    layout: "sidebar-dashboard",
    card_style: "glassmorphism",
    button_style: "sharp-tech",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "soft",
    glass_opacity: 78,
    background_effect: "tech-grid",
  },
  {
    id: "aurora-glass",
    name: "Aurora Frosted Glassmorphism",
    category: "Glass",
    isLight: false,
    accent_color: "#7C3AED",
    secondary_color: "#00D4FF",
    highlight_color: "#F472B6",
    bg: "#08091a",
    sidebarBg: "rgba(11, 14, 34, 0.72)",
    cardBg: "rgba(255, 255, 255, 0.06)",
    text: "#ffffff",
    muted: "#cbd5e1",
    border: "rgba(255, 255, 255, 0.16)",
    orbA: "rgba(124, 58, 237, 0.28)",
    orbB: "rgba(0, 212, 255, 0.22)",
    font: "Space Grotesk",
    layout: "sidebar-dashboard",
    card_style: "glassmorphism",
    button_style: "rounded-glow",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "neon-glow",
    glass_opacity: 82,
    background_effect: "ambient-orbs",
  },
  {
    id: "apple-minimalism",
    name: "Apple-Inspired Minimalism",
    category: "Light",
    isLight: true,
    accent_color: "#121212",
    secondary_color: "#0070AD",
    highlight_color: "#C0C7D1",
    bg: "#f5f5f7",
    sidebarBg: "rgba(255, 255, 255, 0.88)",
    cardBg: "rgba(255, 255, 255, 0.94)",
    text: "#1d1d1f",
    muted: "#6e6e73",
    border: "rgba(0, 0, 0, 0.08)",
    orbA: "rgba(0, 112, 173, 0.08)",
    orbB: "rgba(192, 199, 209, 0.14)",
    font: "Inter",
    layout: "topnav-saas",
    card_style: "minimal-border",
    button_style: "soft-pill",
    border_radius: "pill",
    density: "spacious",
    shadow_glow: "soft",
    glass_opacity: 68,
    background_effect: "clean",
  },
  {
    id: "modern-saas-dashboard",
    name: "Modern SaaS Dashboard",
    category: "Enterprise",
    isLight: false,
    accent_color: "#7C3AED",
    secondary_color: "#10B981",
    highlight_color: "#00D4FF",
    bg: "#090d16",
    sidebarBg: "#060910",
    cardBg: "rgba(17, 24, 39, 0.88)",
    text: "#f1f5f9",
    muted: "#94a3b8",
    border: "rgba(148, 163, 184, 0.16)",
    orbA: "rgba(124, 58, 237, 0.16)",
    orbB: "rgba(16, 185, 129, 0.12)",
    font: "Inter",
    layout: "sidebar-dashboard",
    card_style: "solid",
    button_style: "rounded-glow",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "soft",
    glass_opacity: 40,
    background_effect: "clean",
  },
  {
    id: "cyberpunk-neon",
    name: "Cyberpunk Neon",
    category: "AI & Tech",
    isLight: false,
    accent_color: "#F472B6",
    secondary_color: "#00D4FF",
    highlight_color: "#A3E635",
    bg: "#070312",
    sidebarBg: "#05020b",
    cardBg: "rgba(20, 10, 38, 0.84)",
    text: "#fdf4ff",
    muted: "#e879f9",
    border: "rgba(244, 114, 182, 0.36)",
    orbA: "rgba(244, 114, 182, 0.28)",
    orbB: "rgba(0, 212, 255, 0.22)",
    font: "Space Grotesk",
    layout: "bento-grid",
    card_style: "neumorphic-glow",
    button_style: "sharp-tech",
    border_radius: "sharp",
    density: "compact",
    shadow_glow: "neon-glow",
    glass_opacity: 65,
    background_effect: "tech-grid",
  },
  {
    id: "crimson-dark-premium",
    name: "Crimson Dark Premium",
    category: "Dark",
    isLight: false,
    accent_color: "#DC143C",
    secondary_color: "#F59E0B",
    highlight_color: "#FFFFFF",
    bg: "#0d0608",
    sidebarBg: "#080305",
    cardBg: "rgba(28, 12, 16, 0.86)",
    text: "#fff1f2",
    muted: "#fda4af",
    border: "rgba(220, 20, 60, 0.28)",
    orbA: "rgba(220, 20, 60, 0.24)",
    orbB: "rgba(245, 158, 11, 0.16)",
    font: "Space Grotesk",
    layout: "sidebar-dashboard",
    card_style: "glassmorphism",
    button_style: "sharp-tech",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "neon-glow",
    glass_opacity: 60,
    background_effect: "ambient-orbs",
  },
  {
    id: "emerald-fintech",
    name: "Emerald Green Professional",
    category: "Enterprise",
    isLight: false,
    accent_color: "#10B981",
    secondary_color: "#00D4FF",
    highlight_color: "#A3E635",
    bg: "#04100d",
    sidebarBg: "#030b09",
    cardBg: "rgba(6, 30, 24, 0.80)",
    text: "#ecfdf5",
    muted: "#6ee7b7",
    border: "rgba(16, 185, 129, 0.26)",
    orbA: "rgba(16, 185, 129, 0.24)",
    orbB: "rgba(0, 212, 255, 0.14)",
    font: "Inter",
    layout: "sidebar-dashboard",
    card_style: "neumorphic-glow",
    button_style: "rounded-glow",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "soft",
    glass_opacity: 55,
    background_effect: "ambient-orbs",
  },
  {
    id: "midnight-blue-silver",
    name: "Midnight Blue & Silver",
    category: "Enterprise",
    isLight: false,
    accent_color: "#0F4C81",
    secondary_color: "#C0C7D1",
    highlight_color: "#00D4FF",
    bg: "#050b16",
    sidebarBg: "#030710",
    cardBg: "rgba(15, 28, 51, 0.84)",
    text: "#f1f5f9",
    muted: "#c0c7d1",
    border: "rgba(192, 199, 209, 0.22)",
    orbA: "rgba(15, 76, 129, 0.28)",
    orbB: "rgba(192, 199, 209, 0.12)",
    font: "Inter",
    layout: "sidebar-dashboard",
    card_style: "solid",
    button_style: "rounded-glow",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "soft",
    glass_opacity: 45,
    background_effect: "clean",
  },
  {
    id: "futuristic-ai-workspace",
    name: "Futuristic AI Workspace",
    category: "AI & Tech",
    isLight: false,
    accent_color: "#00D4FF",
    secondary_color: "#7C3AED",
    highlight_color: "#A100FF",
    bg: "#05070e",
    sidebarBg: "#03050a",
    cardBg: "rgba(11, 16, 30, 0.82)",
    text: "#f0f9ff",
    muted: "#94a3b8",
    border: "rgba(0, 212, 255, 0.24)",
    orbA: "rgba(0, 212, 255, 0.24)",
    orbB: "rgba(124, 58, 237, 0.22)",
    font: "Space Grotesk",
    layout: "bento-grid",
    card_style: "glassmorphism",
    button_style: "rounded-glow",
    border_radius: "rounded",
    density: "compact",
    shadow_glow: "neon-glow",
    glass_opacity: 76,
    background_effect: "tech-grid",
  },
  {
    id: "linear-developer-ui",
    name: "Linear-Inspired Developer UI",
    category: "AI & Tech",
    isLight: false,
    accent_color: "#7C3AED",
    secondary_color: "#C0C7D1",
    highlight_color: "#00D4FF",
    bg: "#08090c",
    sidebarBg: "#06070a",
    cardBg: "rgba(20, 22, 28, 0.90)",
    text: "#f8fafc",
    muted: "#94a3b8",
    border: "rgba(255, 255, 255, 0.09)",
    orbA: "rgba(124, 58, 237, 0.14)",
    orbB: "rgba(192, 199, 209, 0.08)",
    font: "JetBrains Mono",
    layout: "sidebar-dashboard",
    card_style: "minimal-border",
    button_style: "sharp-tech",
    border_radius: "sharp",
    density: "compact",
    shadow_glow: "none",
    glass_opacity: 30,
    background_effect: "clean",
  },
  {
    id: "material-design-3",
    name: "Material Design 3",
    category: "Light",
    isLight: true,
    accent_color: "#7C3AED",
    secondary_color: "#0070AD",
    highlight_color: "#10B981",
    bg: "#f3f0fa",
    sidebarBg: "#ffffff",
    cardBg: "rgba(255, 255, 255, 0.96)",
    text: "#1c1b1f",
    muted: "#49454f",
    border: "rgba(124, 58, 237, 0.16)",
    orbA: "rgba(124, 58, 237, 0.10)",
    orbB: "rgba(0, 112, 173, 0.10)",
    font: "Inter",
    layout: "sidebar-dashboard",
    card_style: "solid",
    button_style: "soft-pill",
    border_radius: "pill",
    density: "comfortable",
    shadow_glow: "soft",
    glass_opacity: 20,
    background_effect: "clean",
  },
  {
    id: "purple-galaxy-gradient",
    name: "Purple Galaxy Gradient",
    category: "Glass",
    isLight: false,
    accent_color: "#A100FF",
    secondary_color: "#F472B6",
    highlight_color: "#00D4FF",
    bg: "#0b0518",
    sidebarBg: "#070311",
    cardBg: "rgba(24, 12, 52, 0.78)",
    text: "#faf5ff",
    muted: "#d8b4fe",
    border: "rgba(161, 0, 255, 0.30)",
    orbA: "rgba(161, 0, 255, 0.30)",
    orbB: "rgba(244, 114, 182, 0.24)",
    font: "Space Grotesk",
    layout: "bento-grid",
    card_style: "glassmorphism",
    button_style: "soft-pill",
    border_radius: "pill",
    density: "spacious",
    shadow_glow: "neon-glow",
    glass_opacity: 80,
    background_effect: "ambient-orbs",
  },
  {
    id: "ocean-breeze",
    name: "Ocean Breeze",
    category: "Light",
    isLight: true,
    accent_color: "#0070AD",
    secondary_color: "#10B981",
    highlight_color: "#00D4FF",
    bg: "#f0f9ff",
    sidebarBg: "#ffffff",
    cardBg: "rgba(255, 255, 255, 0.90)",
    text: "#0c4a6e",
    muted: "#0369a1",
    border: "rgba(0, 112, 173, 0.14)",
    orbA: "rgba(0, 212, 255, 0.16)",
    orbB: "rgba(16, 185, 129, 0.12)",
    font: "Inter",
    layout: "topnav-saas",
    card_style: "glassmorphism",
    button_style: "soft-pill",
    border_radius: "rounded",
    density: "spacious",
    shadow_glow: "soft",
    glass_opacity: 72,
    background_effect: "ambient-orbs",
  },
  {
    id: "luxury-black-gold",
    name: "Luxury Black & Gold",
    category: "Dark",
    isLight: false,
    accent_color: "#F59E0B",
    secondary_color: "#FFFFFF",
    highlight_color: "#C0C7D1",
    bg: "#090806",
    sidebarBg: "#050403",
    cardBg: "rgba(20, 18, 12, 0.88)",
    text: "#fffbeb",
    muted: "#fde68a",
    border: "rgba(245, 158, 11, 0.28)",
    orbA: "rgba(245, 158, 11, 0.18)",
    orbB: "rgba(192, 199, 209, 0.10)",
    font: "Georgia",
    layout: "topnav-saas",
    card_style: "solid",
    button_style: "sharp-tech",
    border_radius: "sharp",
    density: "spacious",
    shadow_glow: "soft",
    glass_opacity: 35,
    background_effect: "clean",
  },
  {
    id: "soft-pastel-minimalism",
    name: "Soft Pastel Minimalism",
    category: "Light",
    isLight: true,
    accent_color: "#F472B6",
    secondary_color: "#7C3AED",
    highlight_color: "#10B981",
    bg: "#fdf6fa",
    sidebarBg: "#ffffff",
    cardBg: "rgba(255, 255, 255, 0.92)",
    text: "#312e81",
    muted: "#6b7280",
    border: "rgba(244, 114, 182, 0.18)",
    orbA: "rgba(244, 114, 182, 0.16)",
    orbB: "rgba(124, 58, 237, 0.12)",
    font: "Inter",
    layout: "bento-grid",
    card_style: "minimal-border",
    button_style: "soft-pill",
    border_radius: "pill",
    density: "spacious",
    shadow_glow: "none",
    glass_opacity: 65,
    background_effect: "ambient-orbs",
  },
  {
    id: "neon-tech-dark",
    name: "Neon Tech Dark",
    category: "AI & Tech",
    isLight: false,
    accent_color: "#A3E635",
    secondary_color: "#00D4FF",
    highlight_color: "#7C3AED",
    bg: "#060906",
    sidebarBg: "#040604",
    cardBg: "rgba(12, 18, 12, 0.88)",
    text: "#f7fee7",
    muted: "#bef264",
    border: "rgba(163, 230, 53, 0.28)",
    orbA: "rgba(163, 230, 53, 0.20)",
    orbB: "rgba(0, 212, 255, 0.18)",
    font: "JetBrains Mono",
    layout: "sidebar-dashboard",
    card_style: "neumorphic-glow",
    button_style: "sharp-tech",
    border_radius: "sharp",
    density: "compact",
    shadow_glow: "neon-glow",
    glass_opacity: 50,
    background_effect: "tech-grid",
  },
  {
    id: "windows-fluent-design",
    name: "Windows Fluent Design",
    category: "Light",
    isLight: true,
    accent_color: "#0070AD",
    secondary_color: "#0F4C81",
    highlight_color: "#00D4FF",
    bg: "#eef2f8",
    sidebarBg: "rgba(255, 255, 255, 0.78)",
    cardBg: "rgba(255, 255, 255, 0.84)",
    text: "#1e293b",
    muted: "#475569",
    border: "rgba(15, 76, 129, 0.14)",
    orbA: "rgba(0, 112, 173, 0.12)",
    orbB: "rgba(0, 212, 255, 0.12)",
    font: "Inter",
    layout: "sidebar-dashboard",
    card_style: "glassmorphism",
    button_style: "rounded-glow",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "soft",
    glass_opacity: 82,
    background_effect: "clean",
  },
  {
    id: "deep-space-ai",
    name: "Deep Space AI",
    category: "AI & Tech",
    isLight: false,
    accent_color: "#00D4FF",
    secondary_color: "#0F4C81",
    highlight_color: "#A100FF",
    bg: "#030612",
    sidebarBg: "#02040b",
    cardBg: "rgba(7, 14, 34, 0.84)",
    text: "#e0f2fe",
    muted: "#7dd3fc",
    border: "rgba(0, 212, 255, 0.24)",
    orbA: "rgba(0, 212, 255, 0.22)",
    orbB: "rgba(161, 0, 255, 0.18)",
    font: "Space Grotesk",
    layout: "sidebar-dashboard",
    card_style: "glassmorphism",
    button_style: "rounded-glow",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "neon-glow",
    glass_opacity: 74,
    background_effect: "ambient-orbs",
  },
  {
    id: "swiss-modern-typography",
    name: "Swiss Modern Typography",
    category: "Light",
    isLight: true,
    accent_color: "#DC143C",
    secondary_color: "#121212",
    highlight_color: "#C0C7D1",
    bg: "#fafafa",
    sidebarBg: "#ffffff",
    cardBg: "#ffffff",
    text: "#121212",
    muted: "#52525b",
    border: "rgba(18, 18, 18, 0.16)",
    orbA: "rgba(220, 20, 60, 0.08)",
    orbB: "rgba(18, 18, 18, 0.06)",
    font: "Georgia",
    layout: "topnav-saas",
    card_style: "minimal-border",
    button_style: "sharp-tech",
    border_radius: "sharp",
    density: "spacious",
    shadow_glow: "none",
    glass_opacity: 0,
    background_effect: "clean",
  },
  {
    id: "dark-aurora-saas",
    name: "Dark Aurora SaaS – Neon Violet Glass UI",
    category: "Glass",
    isLight: false,
    accent_color: "#8B5CF6",
    secondary_color: "#A855F7",
    highlight_color: "#C084FC",
    successAccent: "#A3E635",
    bg: "#0B0B10",
    sidebarBg: "#13131B",
    cardBg: "rgba(23, 23, 34, 0.78)",
    text: "#F8FAFC",
    muted: "#A1A1AA",
    border: "rgba(255, 255, 255, 0.08)",
    orbA: "rgba(139, 92, 246, 0.22)",
    orbB: "rgba(168, 85, 247, 0.16)",
    font: "Inter",
    layout: "sidebar-dashboard",
    card_style: "glassmorphism",
    button_style: "rounded-glow",
    border_radius: "rounded",
    density: "comfortable",
    shadow_glow: "soft",
    glass_opacity: 80,
    background_effect: "ambient-orbs",
  },
  {
    id: "glassmorphism-aurora-pro",
    name: "Glassmorphism Aurora Pro",
    category: "Glass",
    isLight: false,
    accent_color: "#00D4FF",
    secondary_color: "#A100FF",
    highlight_color: "#10B981",
    bg: "#060814",
    sidebarBg: "rgba(9, 13, 28, 0.72)",
    cardBg: "rgba(255, 255, 255, 0.08)",
    text: "#ffffff",
    muted: "#cbd5e1",
    border: "rgba(0, 212, 255, 0.25)",
    orbA: "rgba(0, 212, 255, 0.28)",
    orbB: "rgba(161, 0, 255, 0.26)",
    font: "Space Grotesk",
    layout: "bento-grid",
    card_style: "glassmorphism",
    button_style: "soft-pill",
    border_radius: "pill",
    density: "comfortable",
    shadow_glow: "neon-glow",
    glass_opacity: 88,
    background_effect: "ambient-orbs",
  },
];

// Backward compatibility mapping for legacy project themes
const LEGACY_MAP: Record<string, string> = {
  "obsidian-violet": "modern-saas-dashboard",
  "midnight-cyan": "deep-space-ai",
  "sunset-coral": "crimson-dark-premium",
  "minimal-light": "apple-minimalism",
};

export function getThemePreset(themeId?: string): ThemePresetDefinition {
  const resolved = (themeId && (LEGACY_MAP[themeId] || themeId)) || "accenture-corporate-blue";
  return THEME_PRESETS.find((t) => t.id === resolved) || THEME_PRESETS[0];
}

export function resolveSurfacePalette(themeId?: string, overrideLight?: boolean | null) {
  const base = getThemePreset(themeId);
  if (overrideLight === true && !base.isLight) {
    return getThemePreset("apple-minimalism");
  }
  if (overrideLight === false && base.isLight) {
    return getThemePreset("aurora-glass");
  }
  return base;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [124, 58, 237];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function getAccessibleTextColor(bgHex: string): "#0F172A" | "#FFFFFF" {
  const cWhite = getContrastRatio(bgHex, "#FFFFFF");
  const cDark = getContrastRatio(bgHex, "#0F172A");
  return cDark > cWhite ? "#0F172A" : "#FFFFFF";
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = lNorm - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export function generateComplementaryColors(primaryHex: string): {
  secondary_color: string;
  highlight_color: string;
} {
  const [r, g, b] = hexToRgb(primaryHex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
  }

  return {
    secondary_color: hslToHex((h + 165) % 360, Math.min(92, Math.max(60, Math.round(s * 100))), 52),
    highlight_color: hslToHex((h + 35) % 360, Math.min(95, Math.max(65, Math.round(s * 100))), 62),
  };
}
