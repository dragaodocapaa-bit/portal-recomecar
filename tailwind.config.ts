import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { ink: "#111111", mist: "#F5F5F5", pine: { DEFAULT: "#262626", dark: "#0A0A0A", soft: "#E8E8E8" }, dawn: { DEFAULT: "rgb(var(--accent) / <alpha-value>)" }, line: "#DEDEDE" },
    fontFamily: { display: ["var(--font-display)", "serif"], sans: ["var(--font-body)", "system-ui", "sans-serif"] },
    boxShadow: { soft: "0 1px 2px rgba(20,33,31,.04), 0 8px 24px -12px rgba(20,33,31,.12)" },
    keyframes: { blink: { "0%,50%": { opacity: "1" }, "50.01%,100%": { opacity: "0" } }, shimmer: { "100%": { transform: "translateX(100%)" } }, rise: { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } } },
    animation: { rise: "rise .35s ease-out both" } } },
  plugins: [],
} satisfies Config;
