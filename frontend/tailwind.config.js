/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F3F0E8",
        surface: "#FFFcf7",
        rail: "#102033",
        ink: "#142033",
        secondary: "#4C5A6A",
        muted: "#7A8794",
        line: "#DDD6C8",
        accent: "#B45309",
        accentSoft: "#F3E0C8",
        ok: "#1F7A4D",
        danger: "#9F2D2D",
      },
      fontFamily: {
        sans: ["IBM Plex Sans", "sans-serif"],
        serif: ["Source Serif 4", "serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
      boxShadow: {
        raise: "0 10px 30px rgba(16, 32, 51, 0.08)",
      },
      borderRadius: {
        card: "14px",
      },
      maxWidth: {
        app: "1280px",
      },
    },
  },
  plugins: [],
};
