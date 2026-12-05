import type { Config } from "tailwindcss";

// Colour scheme variables (set by src/theme/applyPalette.ts; Sarvix, ADR 0024). Wrapping them in color-mix keeps
// Tailwind's opacity modifiers working, e.g. bg-accent/10.
const token = (value: string) => `color-mix(in srgb, ${value} calc(<alpha-value> * 100%), transparent)`;
const v = (name: string) => token(`var(${name})`);
// Neutral text shades mixed from the scheme's text and background, so gray-* follows every accent and mode.
const shade = (pct: number) => token(`color-mix(in oklab, var(--text) ${pct}%, var(--bg))`);

const config: Config = {
  darkMode: ["selector", '[data-mode="dark"]'],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  // hover: styles only where the pointer can hover (a mouse or trackpad), so a tap on a phone doesn't leave one stuck.
  // Controls that appear on hover are shown on touch screens with [@media(pointer:coarse)] (ADR 0015).
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        accent: v("--accent"),
        "on-accent": v("--on-accent"),
        accent2: v("--accent-2"),
        "accent-soft": v("--accent-soft"),
        "accent-text": v("--accent-text"),
        surface: v("--surface"),
        "surface-muted": v("--surface-2"),
        "surface-strong": v("--surface-3"),
        secondary: v("--secondary"),
        "on-secondary": v("--on-secondary"),
        container: v("--container"),
        "on-container": v("--on-container"),
        income: v("--income"),
        expense: v("--expense"),
        glass: v("--glass"),
        fg: v("--text"),
        muted: v("--text-muted"),
        line: v("--border"),
        border: v("--border"),
        "accent-hover": v("--accent-hover"),
        danger: v("--danger"),
        success: v("--success"),
        warning: v("--warning"),
        "tint-yellow": "var(--tint-yellow)",
        "tint-mint": "var(--tint-mint)",
        "tint-pink": "var(--tint-pink)",
        "tint-lilac": "var(--tint-lilac)",
        "tint-peach": "var(--tint-peach)",
        gray: { 50: shade(4), 100: shade(8), 200: shade(16), 300: shade(30), 400: shade(50), 500: shade(62), 600: shade(72), 700: shade(82), 800: shade(90), 900: shade(96), 950: shade(100) },
        sb: v("--sb-text"),
        "sb-muted": v("--sb-muted"),
        "sb-dim": v("--sb-dim"),
        "sb-active": v("--sb-active-bg"),
        "sb-active-fg": v("--sb-active-text"),
        "sb-line": v("--sb-divider"),
        "sb-hover": v("--sb-hover"),
        "sb-input": v("--sb-input-bg"),
        "sb-icon": v("--sb-icon"),
        "sb-danger": v("--sb-danger"),
      },
      // Accent-coloured text uses --accent-text (the Material primary; inside .legacy-theme, the accent pulled toward
      // the text colour). Fills and borders keep the pure accent.
      textColor: { accent: v("--accent-text") },
      // Every shadow utility maps to one of the two Sarvix shadows (see --neu-* in globals.css), so existing
      // shadow-sm/md/lg classes across the app follow the style.
      boxShadow: {
        sm: "var(--neu-sm)",
        DEFAULT: "var(--neu-sm)",
        md: "var(--neu-md)",
        lg: "var(--neu-md)",
        xl: "var(--neu-lg)",
        "2xl": "var(--neu-lg)",
        inner: "var(--neu-inset)",
        pressed: "var(--neu-pressed)",
        card: "var(--shadow-card)", // the cards' shadow on phones, a hairline border on laptops (globals.css --shadow-card)
      },
      borderRadius: {
        card: "var(--radius-card)", // 20px, the card containers; 24px inside .legacy-theme
        inner: "var(--radius-inner)", // a panel inside a card: the card's corner less its inset, so the corners nest (P02)
        chip: "16px",
      },
    },
  },
  plugins: [],
};

export default config;
