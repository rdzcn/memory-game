import type { Metadata } from "next";
import "@fontsource/silkscreen/700.css";
import "@fontsource/pt-sans/400.css";
import "@fontsource/pt-sans/700.css";
import "@fontsource/cousine/400.css";
import "./globals.css";

export const metadata: Metadata = {
	title: "Memory Game Central",
	description: "Fun memory games for kids!",
	appleWebApp: {
		title: "Memory Game",
	},
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en">
			<body className="font-sans antialiased">{children}</body>
		</html>
	);
}
