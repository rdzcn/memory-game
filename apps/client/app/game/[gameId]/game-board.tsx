"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Trophy, Timer, LogOut, Sparkles, Gamepad2, SquareMousePointer } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import socket from "@client/requests/socketHandler";
import { Button } from "@client/components/ui/button";
import useHeartbeat from "@client/app/hooks/useHeartbeat";
import { MemoryCard } from "../components/memory-card";
import { Card } from "@client/components/ui/card";
import { Badge } from "@client/components/ui/badge";
import { cn } from "@client/lib/utils";
import { getPlayerToken } from "@client/app/utils/player-token";
import { CARD_VALUES, type GameState, type Player } from "@memory-game/common";
import CountUp from "@client/app/components/timer";
import { calculateGameDuration } from "@client/app/utils";

interface GameBoardProps {
	gameId: string;
}

type GameMode = "playing" | "viewing";

const memoryCardClasses = (cardCount: number) => cn(
	"grid grid-cols-6 gap-2 md:grid-cols-6 md:gap-4 w-fit mx-auto",
	cardCount === 16 && "md:grid-cols-8",
	cardCount === 24 && "md:grid-cols-12",
)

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

	if (!game) return null;

	const matchedPairs = game.cards.filter((card) => card.isMatched).length / 2;

	const handleFlipCard = ({ id }: { id: number }) => {
		if (playerId !== game.currentTurn || game.flippedCards?.length === 2) {
			return;
		}
		emitAsPlayer("flip-card", { id });
	};

	return (
		<div className="min-h-screen bg-gradient-to-b from-purple-50 to-blue-50 p-4 md:p-8">
			<div className="max-w-6xl mx-auto">
				<div className="mb-4 text-center">
					<h1 className="text-3xl md:text-4xl font-bold text-purple-700 mb-2 flex items-center justify-center gap-2">
						<Gamepad2 className="h-8 w-8" />
						Memory Match
					</h1>
					<p className="text-purple-600">Find all the matching pairs!</p>
				</div>
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-2">
					<div className="flex items-center gap-2">
						<Timer className="h-5 w-5 text-blue-600" />
						{game.startedAt ? <span className="font-mono text-lg font-bold text-blue-700"><CountUp startedAt={game.startedAt} finishedAt={game.finishedAt} /></span> : <span className="font-mono text-lg font-bold text-blue-700">00:00</span>}
					</div>
					<div className="flex items-center gap-2">
						<Trophy className="h-5 w-5 text-amber-500" />
						<span className="font-bold text-amber-700">
							Pairs: {matchedPairs}/{game.cards?.length / 2}
						</span>
					</div>
					<div className="flex items-center gap-2">
						<SquareMousePointer className="h-5 w-5 text-amber-500" />
						<span className="font-bold text-amber-700">
							{`Total Flips: ${game.totalMoves}`}
						</span>
					</div>
				</div>
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
					{/* Player 1 */}
					<Card
						key={player?.id}
						className={cn(
							"p-4 transition-all duration-300",
							player?.id === game.currentTurn
								? "bg-gradient-to-r from-blue-100 to-purple-100 shadow-lg"
								: "bg-white",
						)}
					>
						<div className="flex items-center justify-between">
							<div className="flex items-center gap-3">
								<div>
									<div className="font-bold text-lg text-purple-900">{player?.name}</div>
									<div className="flex items-center gap-1">
										<span className="text-amber-600 font-medium">Score: {player?.score}</span>
										{player?.id === game.currentTurn && (
											<motion.div
												animate={{ scale: [1, 1.2, 1] }}
												transition={{ repeat: Number.POSITIVE_INFINITY, duration: 2 }}
											>
												<Sparkles className="h-4 w-4 text-yellow-500" />
											</motion.div>
										)}
									</div>
								</div>
							</div>
						</div>
					</Card>
					{/* Game Mode */}
					<Card className="p-4 bg-white">
						<div className="flex flex-col items-center justify-center gap-2">
							<h3 className="font-bold text-purple-700">Game in Progress</h3>
							<Button
								variant="outline"
								size="sm"
								className="text-red-600 border-red-200 hover:bg-red-50"
								onClick={handleLeaveGame}
							>
								<LogOut className="h-4 w-4 mr-1" />
								Leave Game
							</Button>
						</div>
					</Card>
					{/* Player 2 */}
					{game?.playMode === "multi-player" ? <Card
						key={otherPlayer?.id}
						className={cn(
							"p-4 transition-all duration-300",
							otherPlayer?.id === game.currentTurn
								? "bg-gradient-to-r from-blue-100 to-purple-100 shadow-lg"
								: "bg-white",
						)}
					>
						<div className="flex items-center justify-between">
							<div className="flex items-center gap-3">
								<div>
									<div className="flex items-center gap-2">
										<div className="font-bold text-lg text-purple-900">{otherPlayer?.name || "Player 2"}</div>
										{playerId && !otherPlayer ? (
											<Badge variant="secondary" className="bg-yellow-100 text-yellow-700 border border-yellow-200">
												Waiting to join...
											</Badge>
										) : null}
									</div>
									<div className="flex items-center gap-1">
										<span className="text-amber-600 font-medium">Score: {otherPlayer?.score ?? 0}</span>
										{otherPlayer?.id === game.currentTurn && (
											<motion.div
												animate={{ scale: [1, 1.2, 1] }}
												transition={{ repeat: Number.POSITIVE_INFINITY, duration: 2 }}
											>
												<Sparkles className="h-4 w-4 text-yellow-500" />
											</motion.div>
										)}
									</div>
								</div>
							</div>
						</div>
					</Card> : null}

				</div>
				<div className={memoryCardClasses(game.cardCount)}>
					<AnimatePresence>
						{game.cards?.map((card, index) => (
							<motion.div
								key={card.id}
								initial={{ opacity: 0, scale: 0.8 }}
								animate={{ opacity: 1, scale: 1 }}
								exit={{ opacity: 0, scale: 0.8 }}
								transition={{ duration: 0.3, delay: index * 0.03 }}
								className="aspect-square"
							>
								<MemoryCard
									key={`${card.id}`}
									card={card}
									handleFlipCard={handleFlipCard}
								/>
							</motion.div>
						))}

					</AnimatePresence>
				</div>
				{game.status === "finished" && (
					<motion.div
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
					>
						<motion.div
							initial={{ scale: 0.8, y: 20 }}
							animate={{ scale: 1, y: 0 }}
							className="bg-white rounded-xl p-6 max-w-md text-center shadow-2xl"
						>
							<motion.div
								animate={{
									rotate: [0, 10, -10, 10, -10, 0],
									y: [0, -10, 0],
								}}
								transition={{ duration: 1.5, repeat: Number.POSITIVE_INFINITY, repeatDelay: 1 }}
								className="text-6xl mb-4"
							>
								🏆
							</motion.div>
							<h2 className="text-2xl font-bold text-purple-700 mb-2">Congratulations!</h2>
							<p className="text-gray-600 mb-4">{`${calculateGameDuration(game.startedAt, game.finishedAt)}!`}</p>
							<div className="flex flex-col mb-6">
								<h3 className="font-bold text-purple-600 mb-2">Final Scores:</h3>
								<div className="flex justify-center gap-6">
									{game.players.map((player) => (
										<div key={player.id} className="text-center">
											<div className="font-medium text-purple-900">{player.name}</div>
											<div className="text-amber-600 font-bold">{player.score}</div>
										</div>
									))}
								</div>
								<div className="flex justify-center gap-6">
									<div className="text-center">
										<div className="font-medium text-purple-900">Total flips</div>
										<div className="text-amber-600 font-bold">{game.totalMoves}</div>
									</div>
									<div className="text-center">
										<div className="font-medium text-purple-900">Game score</div>
										<div className="text-amber-600 font-bold">{game.gameScore}</div>
									</div>
								</div>
							</div>
							<div className="flex gap-2 justify-center">
								<Button
									onClick={() => router.push("/")}
									className="bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600"
								>
									Go to the Playground
								</Button>
							</div>
						</motion.div>
					</motion.div>
				)}
			</div>
		</div>
	);
}
