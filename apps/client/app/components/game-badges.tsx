import { Badge } from "@client/components/ui/badge";
import type { GameStatus } from "@memory-game/common";

const DIFFICULTIES = {
	12: { label: "Easy", variant: "secondary" },
	16: { label: "Medium", variant: "accent" },
	24: { label: "Hard", variant: "destructive" },
} as const;

const STATUSES = {
	waiting: { label: "Waiting", variant: "outline" },
	playing: { label: "In Progress", variant: "default" },
	finished: { label: "Finished", variant: "success" },
} as const;

export function DifficultyBadge({ cardCount }: { cardCount: number }) {
	const { label, variant } = DIFFICULTIES[
		cardCount as keyof typeof DIFFICULTIES
	] ?? { label: "Custom", variant: "secondary" };
	return <Badge variant={variant}>{`${label} (${cardCount} pairs)`}</Badge>;
}

export function StatusBadge({ status }: { status: GameStatus }) {
	const { label, variant } = STATUSES[status];
	return <Badge variant={variant}>{label}</Badge>;
}
