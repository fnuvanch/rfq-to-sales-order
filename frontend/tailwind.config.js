/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#f4f1ec",
        surface: "#ffffff",
        raised: "#f7f4ef",
        rail: "#fbfaf7",
        ink: "#1c1917",
        secondary: "#44403c",
        muted: "#78716c",
        line: "rgba(28, 25, 23, 0.10)",
        accent: "#c45c26",
        "accent-hover": "#a34a1c",
        "accent-soft": "#f8ede4",
        "accent-ink": "#7a3410",
        ok: "#166534",
        "ok-soft": "#dcfce7",
        warn: "#92400e",
        "warn-soft": "#fef3c7",
        danger: "#b42318",
        "danger-soft": "#fee4e2",
      },
      fontFamily: {
        sans: ["IBM Plex Sans", "Segoe UI", "sans-serif"],
        serif: ["Source Serif 4", "Georgia", "serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        raise: "0 1px 2px rgba(28, 25, 23, 0.05)",
      },
      borderRadius: {
        control: "10px",
        card: "14px",
      },
      maxWidth: {
        app: "1280px",
      },
    },
  },
  plugins: [],
};
