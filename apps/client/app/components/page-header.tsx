import type { ReactNode } from "react";
import { Gamepad2 } from "lucide-react";

interface PageHeaderProps {
	title: string;
	subtitle: string;
	children?: ReactNode;
}

export function PageHeader({ title, subtitle, children }: PageHeaderProps) {
	return (
		<header className="border-b-2">
			<div className="mx-auto flex min-h-[98px] max-w-[1400px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
				<div className="flex min-w-0 items-center gap-4">
					<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border-2 bg-primary text-primary-foreground shadow-hard-sm">
						<Gamepad2 className="h-6 w-6" aria-hidden />
					</div>
					<div className="min-w-0">
						<h1 className="break-words font-display text-lg font-bold leading-tight sm:text-2xl sm:leading-7">
							{title}
						</h1>
						<p className="text-sm text-muted-foreground">
							{subtitle}
						</p>
					</div>
				</div>
				{children}
			</div>
		</header>
	);
}
