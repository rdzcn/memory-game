import Link from "next/link";
import { motion } from "framer-motion";
import { Trophy } from "lucide-react";
import { Stat } from "@client/app/components/stat";
import { formatDuration } from "@client/app/utils";
import { Button } from "@client/components/ui/button";
import { Card } from "@client/components/ui/card";
import type { GameState } from "@memory-game/common";

const getHeadline = ({ playMode, winner }: GameState) => {
	if (playMode === "single-player") return "Congratulations!";
	return winner ? `${winner.name} wins!` : "It's a draw!";
};

export function GameResult({ game }: { game: GameState }) {
	return (
		<motion.div
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-foreground/60 p-4"
		>
			<motion.div
				role="dialog"
				aria-modal="true"
				aria-labelledby="game-result-title"
				initial={{ scale: 0.8, y: 20 }}
				animate={{ scale: 1, y: 0 }}
				className="m-auto w-full max-w-md"
			>
				<Card className="p-6 text-center sm:p-8">
					<motion.div
						animate={{ rotate: [0, 8, -8, 8, -8, 0] }}
						transition={{
							duration: 1.2,
							repeat: Number.POSITIVE_INFINITY,
							repeatDelay: 1.5,
						}}
						className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-xl border-2 bg-warning text-score shadow-hard"
					>
						<Trophy className="h-8 w-8" aria-hidden />
					</motion.div>
					<h2
						id="game-result-title"
						className="break-words font-display text-xl font-bold sm:text-2xl"
					>
						{getHeadline(game)}
					</h2>
					<ul className="my-6 space-y-2 border-y-2 border-divider py-4">
						{game.players.map((player) => (
							<li
								key={player.id}
								className="flex items-center justify-between gap-4 text-base font-bold"
							>
								<span className="truncate">{player.name}</span>
								<span className="shrink-0 font-display text-xl">
									{player.score}
								</span>
							</li>
						))}
					</ul>
					<dl className="mb-6 grid grid-cols-3 gap-4">
						<Stat label="Duration" numeric>
							{game.startedAt && game.finishedAt
								? formatDuration(game.startedAt, game.finishedAt)
								: "-"}
						</Stat>
						<Stat label="Total Flips" numeric>
							{game.totalMoves}
						</Stat>
						<Stat label="Game Score" numeric className="text-score">
							{game.gameScore}
						</Stat>
					</dl>
					<Button asChild className="w-full">
						<Link href="/" autoFocus>
							Go to the Playground
						</Link>
					</Button>
				</Card>
			</motion.div>
		</motion.div>
	);
}
