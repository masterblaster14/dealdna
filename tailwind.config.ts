import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0E1117",
        panel: "#161B25",
        panel2: "#1B2130",
        hair: "#232A36",
        txt: "#E6EAF2",
        sub: "#8A94A6",
        violet: "#8B5CF6",
        signal: "#34D399",
        amber: "#F59E0B",
        alert: "#F87171",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
