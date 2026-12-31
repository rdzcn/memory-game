import type { ReactNode } from "react";
import { cn } from "@client/lib/utils";

interface StatProps {
	label: string;
	children: ReactNode;
	/** Numbers use the monospace font so they don't jump while counting. */
	numeric?: boolean;
	className?: string;
}

export function Stat({ label, children, numeric, className }: StatProps) {
	return (
		<div className="min-w-0">
			<dt className="text-xs font-bold tracking-wide text-muted-foreground">
				{label}
			</dt>
			<dd
				className={cn(
					"mt-0.5 truncate",
					numeric ? "font-mono text-[13px]" : "text-sm font-bold",
					"leading-5",
					className,
				)}
			>
				{children}
			</dd>
		</div>
	);
}
