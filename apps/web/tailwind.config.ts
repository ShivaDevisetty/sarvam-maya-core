import type { Config } from "tailwindcss";

// Palette colours are CSS variables (set by src/theme/applyPalette.ts). Wrapping them in color-mix keeps
// Tailwind's opacity modifiers working, e.g. bg-accent/10.
const token = (value: string) => `color-mix(in srgb, ${value} calc(<alpha-value> * 100%), transparent)`;
const v = (name: string) => token(`var(${name})`);
// Neutral text shades mixed from the palette's text and background, so gray-* follows every palette and mode.
const shade = (pct: number) => token(`color-mix(in oklab, var(--text) ${pct}%, var(--bg))`);

const config: Config = {
  darkMode: ["selector", '[data-mode="dark"]'],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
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
      },
      // Accent-coloured text uses --accent-text (accent pulled toward the text colour in light mode), so a bright
      // accent such as Turmeric stays readable as text on a light background. Fills and borders keep the pure accent.
      textColor: { accent: v("--accent-text") },
      // Flat + neumorphic soft UI: every shadow utility is a soft double shadow mixed from the palette background
      // (see --neu-* in globals.css), so existing shadow-sm/md/lg classes across the app follow the style.
      boxShadow: {
        sm: "var(--neu-sm)",
        DEFAULT: "var(--neu-sm)",
        md: "var(--neu-md)",
        lg: "var(--neu-md)",
        xl: "var(--neu-lg)",
        "2xl": "var(--neu-lg)",
        inner: "var(--neu-inset)",
        pressed: "var(--neu-pressed)",
      },
      borderRadius: {
        card: "24px",
        chip: "16px",
      },
    },
  },
  plugins: [],
};

export default config;
