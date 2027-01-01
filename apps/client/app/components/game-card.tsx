"use client";

import Link from "next/link";
import { Card, CardStrip, type StripColor } from "@client/components/ui/card";
import { Button } from "@client/components/ui/button";
import type { GameState } from "@memory-game/common";
import { formatDuration } from "../utils";
import { getPlayerToken } from "../utils/player-token";
import { DifficultyBadge, StatusBadge } from "./game-badges";
import JoinGameDialog from "./join-game-dialog";
import { Stat } from "./stat";
import CountUp from "./timer";

function GameStats({ game }: { game: GameState }) {
	const { status, players, winner, startedAt, finishedAt } = game;
	const matchedPairs = game.cards.filter((card) => card.isMatched).length / 2;
	const currentPlayer = players.find(({ id }) => id === game.currentTurn);

	return (
		<dl className="grid grid-cols-2 gap-4">
			<Stat label="Players" numeric>
				{game.playMode === "multi-player"
					? `${players.length}/2`
					: players.length}
			</Stat>
			{status === "finished" ? (
				<>
					<Stat label="Winner">{winner?.name ?? "Draw"}</Stat>
					<Stat label="Duration" numeric>
						{startedAt && finishedAt
							? formatDuration(startedAt, finishedAt)
							: "-"}
					</Stat>
					<Stat label="Game Score" numeric className="text-score">
						{game.gameScore}
					</Stat>
				</>
			) : (
				<>
					<Stat label={status === "waiting" ? "Created By" : "Current Turn"}>
						{currentPlayer?.name ?? "-"}
					</Stat>
					<Stat label="Elapsed" numeric>
						<CountUp startedAt={startedAt} />
					</Stat>
					<Stat label="Pairs Found" numeric className="text-score">
						{matchedPairs}/{game.cardCount}
					</Stat>
				</>
			)}
		</dl>
	);
}

function GameAction({ game }: { game: GameState }) {
	const seat = game.players.find(({ id }) => getPlayerToken(id));

	if (game.status !== "finished" && seat) {
		return (
			<Button asChild variant="accent" className="w-full">
				<Link href={`/game/${game.id}?playerId=${seat.id}`}>Resume Game</Link>
			</Button>
		);
	}
	if (game.status === "waiting") {
		return <JoinGameDialog gameId={game.id} />;
	}
	return (
		<Button asChild className="w-full">
			<Link href={`/game/${game.id}`}>
				{game.status === "finished" ? "View Game" : "Watch Game"}
			</Link>
		</Button>
	);
}

const STRIPS: Record<number, StripColor> = {
	12: "success",
	16: "primary",
	24: "accent",
};

export function GameCard({ game }: { game: GameState }) {
	return (
		<Card className="flex flex-col overflow-hidden">
			<CardStrip color={STRIPS[game.cardCount] ?? "primary"} />
			<div className="flex flex-1 flex-col p-6">
				<div className="flex items-start justify-between gap-3">
					<h3 className="min-w-0 break-words heading text-[17px] leading-[26px]">
						{game.title}
					</h3>
					<StatusBadge status={game.status} />
				</div>
				<div className="mb-6 border-b-2 border-divider pb-4">
					<DifficultyBadge cardCount={game.cardCount} />
				</div>
				<GameStats game={game} />
				<div className="mt-auto pt-6">
					<GameAction game={game} />
				</div>
			</div>
		</Card>
	);
}
