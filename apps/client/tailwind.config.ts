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
				display: ["Rubik", "sans-serif"],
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
				trophy: color("trophy"),
				primary: colorPair("primary"),
				secondary: colorPair("secondary"),
				muted: colorPair("muted"),
				accent: colorPair("accent"),
				destructive: colorPair("destructive"),
				success: colorPair("success"),
				card: colorPair("card"),
				popover: colorPair("popover"),
			},
			borderRadius: {
				xl: "calc(var(--radius) * 2)",
				lg: "var(--radius)",
				md: "calc(var(--radius) - 2px)",
				sm: "calc(var(--radius) - 4px)",
			},
			boxShadow: {
				hard: "0 5px 0 rgb(var(--border))",
				"hard-sm": "0 4px 0 rgb(var(--border))",
			},
		},
	},
	plugins: [animate],
} satisfies Config;

export default config;
