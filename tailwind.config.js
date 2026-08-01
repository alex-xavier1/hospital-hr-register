/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1C2624",
        paper: "#F6F4EF",
        "paper-raised": "#FFFFFF",
        teal: "#1F4B48",
        "teal-deep": "#12302E",
        gold: "#B4863A",
        "gold-soft": "#E7D9BC",
        rust: "#A2513B",
        "rust-soft": "#F5EAE7",
        sage: "#4C7A5E",
        "sage-soft": "#EAF3EC",
        line: "#DCD6C8",
        mute: "#8A8371",
      },
      fontFamily: {
        serif: ["'Source Serif 4'", "serif"],
        sans: ["'IBM Plex Sans'", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
    },
  },
  plugins: [],
};
