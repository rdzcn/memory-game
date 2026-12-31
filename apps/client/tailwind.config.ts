import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const color = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const colorPair = (name: string) => ({
	DEFAULT: color(name),
	foreground: color(`${name}-foreground`),
});

const config = {
	content: ["./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
	theme: {
		extend: {
			fontFamily: {
				sans: ["PT Sans", "sans-serif"],
				display: ["Silkscreen", "monospace"],
				mono: ["Cousine", "monospace"],
			},
			colors: {
				background: color("background"),
				foreground: color("foreground"),
				border: color("border"),
				divider: color("divider"),
				input: color("input"),
				ring: color("ring"),
				score: color("score"),
				online: color("online"),
				primary: colorPair("primary"),
				secondary: colorPair("secondary"),
				muted: colorPair("muted"),
				accent: colorPair("accent"),
				destructive: colorPair("destructive"),
				success: colorPair("success"),
				warning: colorPair("warning"),
				card: colorPair("card"),
				popover: colorPair("popover"),
			},
			borderRadius: {
				xl: "calc(var(--radius) + 4px)",
				lg: "var(--radius)",
				md: "calc(var(--radius) - 2px)",
				sm: "calc(var(--radius) - 4px)",
			},
			boxShadow: {
				hard: "4px 4px 0 rgb(var(--border))",
				"hard-sm": "3px 3px 0 rgb(var(--border))",
			},
		},
	},
	plugins: [animate],
} satisfies Config;

export default config;
