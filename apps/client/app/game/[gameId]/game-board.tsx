"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import socket from "@client/requests/socketHandler";
import { DifficultyBadge, StatusBadge } from "@client/app/components/game-badges";
import { PageHeader } from "@client/app/components/page-header";
import { Stat } from "@client/app/components/stat";
import CountUp from "@client/app/components/timer";
import useHeartbeat from "@client/app/hooks/useHeartbeat";
import { getPlayerToken } from "@client/app/utils/player-token";
import { Button } from "@client/components/ui/button";
import { Card } from "@client/components/ui/card";
import { cn } from "@client/lib/utils";
import { CARD_VALUES, type GameState, type Player } from "@memory-game/common";
import { GameResult } from "../components/game-result";
import { MemoryCard } from "../components/memory-card";
import { PlayerCard } from "../components/player-card";

interface GameBoardProps {
	gameId: string;
}

type GameMode = "playing" | "viewing";

const getBoardClasses = (cardCount: number) => cn(
	"mx-auto grid grid-cols-4 gap-2 sm:gap-4",
	cardCount === 12 && "max-w-[680px] sm:grid-cols-6",
	cardCount === 16 && "max-w-[880px] sm:grid-cols-8",
	cardCount === 24 && "max-w-[1320px] grid-cols-6 sm:grid-cols-8 lg:grid-cols-12",
);

export default function GameBoard({ gameId }: GameBoardProps) {
	const [game, setGame] = useState<GameState | null>(null);
	const searchParams = useSearchParams();
	const router = useRouter();
	const playerId = searchParams.get("playerId");
	const gameMode: GameMode = playerId ? "playing" : "viewing";

	let player: Player | undefined;
	let otherPlayer: Player | undefined;

	if (gameMode === "playing") {
		player = game?.players?.find((player) => player.id === playerId);
		otherPlayer = game?.players?.find((player) => player.id !== playerId);
	} else {
		player = game?.players?.[0];
		otherPlayer = game?.players?.[1];
	}

	useHeartbeat({ socket, gameId, playerId, isFinished: game?.status === "finished" });

	const emitAsPlayer = useCallback((event: string, data?: object) => {
		if (!playerId) return;
		const token = getPlayerToken(playerId);
		socket.emit(event, { ...data, gameId, playerId, token });
	}, [gameId, playerId]);

	useEffect(() => {
		// The server reveals a card only when it's flipped, load all images early
		// so that neither the delay nor the requests depend on the actual cards
		for (const value of CARD_VALUES) {
			new window.Image().src = `/images/${value}.svg`;
		}
	}, []);

	const handleLeaveGame = useCallback(() => {
		if (gameMode === "playing") {
			emitAsPlayer("leave-game");
		}
		router.push("/");
	}, [gameMode, router, emitAsPlayer]);

	useEffect(() => {
		// Someone else's link or a lost session, only watching is possible
		if (playerId && !getPlayerToken(playerId)) {
			router.replace(`/game/${gameId}`);
			return;
		}

		const handleGameUpdated = (updatedGame: GameState) => {
			if (updatedGame.id === gameId) {
				setGame(updatedGame);
			}
		};
		const handleGameNotFound = (data: { gameId: string }) => {
			if (data.gameId === gameId) {
				router.push("/");
			}
		};
		// Rooms are lost on every disconnect, so enter again on each connect
		const enterGame = () => {
			if (playerId) {
				emitAsPlayer("register-socket");
			} else {
				socket.emit("watch-game", { gameId });
				socket.emit("request-game-state", { gameId });
			}
		};

		socket.on("game-state", handleGameUpdated);
		socket.on("game-updated", handleGameUpdated);
		socket.on("turn-switched", handleGameUpdated);
		socket.on("game-not-found", handleGameNotFound);
		socket.on("connect", enterGame);
		if (socket.connected) {
			enterGame();
		}

		return () => {
			socket.off("game-state", handleGameUpdated);
			socket.off("game-updated", handleGameUpdated);
			socket.off("turn-switched", handleGameUpdated);
			socket.off("game-not-found", handleGameNotFound);
			socket.off("connect", enterGame);
			if (socket.connected) {
				socket.emit("unregister-socket", { gameId });
			}
		};
	}, [gameId, playerId, router, emitAsPlayer]);

	useEffect(() => {
		if (
			game?.flippedCards.length === 2 &&
			game.flippedCards[0].value !== game.flippedCards[1].value &&
			game.currentTurn === playerId
		) {
			const timeout = setTimeout(() => {
				emitAsPlayer("switch-turn");
			}, 1000);
			return () => clearTimeout(timeout);
		}
	}, [game, playerId, emitAsPlayer]);

	if (!game) {
		return (
			<p className="flex min-h-screen items-center justify-center font-display font-bold">
				Loading game...
			</p>
		);
	}

	const matchedPairs = game.cards.filter((card) => card.isMatched).length / 2;
	const isPlaying = game.status === "playing";
	const canFlip =
		isPlaying && playerId === game.currentTurn && game.flippedCards.length < 2;
	const isMultiPlayer = game.playMode === "multi-player";

	return (
		<MotionConfig reducedMotion="user">
			<div className="min-h-screen">
				<PageHeader title={game.title} subtitle="Find all the matching pairs!">
					<div className="flex flex-wrap items-center gap-3">
						<StatusBadge status={game.status} />
						<DifficultyBadge cardCount={game.cardCount} />
						<Button variant="destructive" onClick={handleLeaveGame}>
							<LogOut aria-hidden />
							{gameMode === "playing" ? "Leave Game" : "Stop Watching"}
						</Button>
					</div>
				</PageHeader>
				<main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
					<div
						className={cn(
							"mb-8 grid gap-4 sm:gap-6",
							isMultiPlayer ? "grid-cols-2 md:grid-cols-3" : "md:grid-cols-2",
						)}
					>
						<PlayerCard
							player={player}
							isActive={isPlaying && player?.id === game.currentTurn}
							isYou={gameMode === "playing"}
						/>
						<Card
							className={cn(
								"flex items-center px-4 py-3 sm:px-6 sm:py-4",
								isMultiPlayer && "order-first col-span-2 md:order-none md:col-span-1",
							)}
						>
							<dl className="grid w-full grid-cols-3 gap-4 text-center">
								<Stat label="Time" numeric className="text-lg">
									<CountUp
										startedAt={game.startedAt}
										finishedAt={game.finishedAt}
									/>
								</Stat>
								<Stat label="Pairs" numeric className="text-lg">
									{matchedPairs}/{game.cardCount}
								</Stat>
								<Stat label="Total Flips" numeric className="text-lg">
									{game.totalMoves}
								</Stat>
							</dl>
						</Card>
						{isMultiPlayer && (
							<PlayerCard
								player={otherPlayer}
								isActive={isPlaying && otherPlayer?.id === game.currentTurn}
								isYou={false}
							/>
						)}
					</div>
					<div className={getBoardClasses(game.cardCount)}>
						{game.cards.map((card, index) => (
							<motion.div
								key={card.id}
								initial={{ opacity: 0, scale: 0.8 }}
								animate={{ opacity: 1, scale: 1 }}
								transition={{ duration: 0.3, delay: index * 0.02 }}
								className="aspect-square"
							>
								<MemoryCard
									card={card}
									position={index + 1}
									disabled={!canFlip}
									onFlip={(id) => emitAsPlayer("flip-card", { id })}
								/>
							</motion.div>
						))}
					</div>
				</main>
				{game.status === "finished" && <GameResult game={game} />}
			</div>
		</MotionConfig>
	);
}
