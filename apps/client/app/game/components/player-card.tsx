import { Badge } from "@client/components/ui/badge";
import { Card } from "@client/components/ui/card";
import { cn } from "@client/lib/utils";
import type { Player } from "@memory-game/common";

interface PlayerCardProps {
	player?: Player;
	isActive: boolean;
	isYou: boolean;
}

export function PlayerCard({ player, isActive, isYou }: PlayerCardProps) {
	return (
		<Card
			className={cn(
				"flex min-w-0 items-center justify-between gap-3 px-4 py-3 transition-colors sm:px-6 sm:py-4",
				isActive && "bg-primary text-primary-foreground",
			)}
		>
			<div className="min-w-0">
				<p className="truncate text-base font-bold">
					{player?.name ?? "Player 2"}
					{isYou && " (you)"}
				</p>
				<div className="mt-1 flex h-7 items-center">
					{isActive && (
						<Badge variant="accent">{isYou ? "Your Turn" : "Playing"}</Badge>
					)}
					{!player && <Badge variant="secondary">Waiting...</Badge>}
				</div>
			</div>
			<p className="heading text-4xl font-black leading-none">
				<span className="sr-only">Score: </span>
				{player?.score ?? 0}
			</p>
		</Card>
	);
}
