import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        accent: "var(--accent-color)",
        surface: "var(--surface-color)",
        "surface-muted": "var(--surface-muted)",
        "tint-yellow": "var(--tint-yellow)",
        "tint-mint": "var(--tint-mint)",
        "tint-pink": "var(--tint-pink)",
        "tint-lilac": "var(--tint-lilac)",
        "tint-peach": "var(--tint-peach)",
        // Muted text grays, tinted toward the lilac theme and darkened so small text passes 4.5:1
        // on the page background and on the pastel tint cards (Tailwind's defaults were about 4.0:1 and 2.4:1).
        gray: { 400: "#646880", 500: "#565b73" },
        sb: "var(--sb-text)",
        "sb-muted": "var(--sb-muted)",
        "sb-dim": "var(--sb-dim)",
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
