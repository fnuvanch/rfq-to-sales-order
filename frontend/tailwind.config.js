/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F8F9FB",
        surface: "#FFFFFF",
        raised: "#F3F4F6",
        rail: "#FFFFFF",
        ink: "#111827",
        secondary: "#4B5563",
        muted: "#6B7280",
        line: "#E5E7EB",
        accent: "var(--brand, #D97706)",
        "accent-hover": "var(--brand-hover, #B45309)",
        "accent-soft": "var(--brand-soft, #FEF3C7)",
        "accent-ink": "var(--brand-text, #92400E)",
        ok: "#065F46",
        "ok-soft": "#ECFDF5",
        warn: "#92400E",
        "warn-soft": "#FFFBEB",
        danger: "#9F1239",
        "danger-soft": "#FFF1F2",
      },
      fontFamily: {
        sans: ["IBM Plex Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["Source Serif 4", "Georgia", "serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        raise: "0 1px 2px rgba(15, 23, 42, 0.04)",
      },
      borderRadius: {
        control: "8px",
        card: "12px",
      },
      maxWidth: {
        app: "1440px",
      },
    },
  },
  plugins: [],
};
