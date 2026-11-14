import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1120px" },
    },
    extend: {
      colors: {
        ink: {
          DEFAULT: "var(--ink)",
          soft: "var(--ink-soft)",
          line: "var(--ink-line)",
        },
        paper: {
          DEFAULT: "var(--paper)",
          dim: "var(--paper-dim)",
        },
        card: "var(--card)",
        line: {
          DEFAULT: "var(--line)",
          soft: "var(--line-soft)",
        },
        text: {
          DEFAULT: "var(--text)",
          dim: "var(--text-dim)",
          faint: "var(--text-faint)",
        },
        on: {
          ink: {
            DEFAULT: "var(--on-ink)",
            dim: "var(--on-ink-dim)",
          }
        },
        amber: {
          DEFAULT: "var(--amber)",
          deep: "var(--amber-deep)",
          ink: "var(--amber-ink)",
          // Accessible amber for text on paper; use instead of text-amber for words people read.
          text: "var(--amber-text)",
          display: "var(--amber-display)",
          // Same, for text sitting on ink surfaces (which flip between dark and light per theme).
          "on-ink": "var(--amber-on-ink)",
          "on-ink-display": "var(--amber-on-ink-display)",
        },
        green: {
          DEFAULT: "var(--green)",
          ink: "var(--green-ink)",
          text: "var(--green-text)",
        },
        red: {
          DEFAULT: "var(--red)",
          ink: "var(--red-ink)",
          text: "var(--red-text)",
        },
        blue: {
          DEFAULT: "var(--blue)",
          text: "var(--blue-text)",
        },
        // Brand green: primary actions, links, selected states.
        primary: {
          DEFAULT: "var(--primary)",
          hover: "var(--primary-hover)",
          soft: "var(--primary-soft)",
          text: "var(--primary-text)",
        },
        // Yellow-green accent for the home hero ("leaf" so Tailwind's own `lime` scale stays intact).
        leaf: {
          DEFAULT: "var(--leaf)",
          hover: "var(--leaf-hover)",
          ink: "var(--leaf-ink)",
          text: "var(--leaf-text)",
        },
        // Public-site brand teal: pill-button fill, text on it, and the decorative washes.
        brand: {
          fill: "var(--brand-fill)",
          "fill-hover": "var(--brand-fill-hover)",
          ink: "var(--brand-ink)",
          sky: "var(--sky-tint)",
          mint: "var(--mint-tint)",
        },
        // Hero banner: dark green in the app, soft mint on the public site (text colour flips with it).
        banner: {
          from: "var(--banner-from)",
          to: "var(--banner-to)",
          on: "var(--on-banner)",
          "on-dim": "var(--on-banner-dim)",
        },
      },
      fontFamily: {
        // Headings use the body family too; the alias keeps existing `font-display` classes working.
        display: ["var(--font-sans)", "sans-serif"],
        sans: ["var(--font-sans)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
