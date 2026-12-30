export type GameStatus = "waiting" | "playing" | "finished";

export type PlayMode = "single-player" | "multi-player";

export interface Player {
	id: string;
	name: string;
	score: number;
}

export interface GameState {
	title: string;
	players: Player[];
	id: string;
	currentTurn: string;
	status: GameStatus;
	flippedCards: Card[];
	lastFlippedCard: Card | undefined;
	winner: Player | undefined;
	cards: Card[];
	cardCount: number;
	createdAt: number;
	startedAt?: number;
	finishedAt?: number;
	gameScore: number;
	totalMoves: number;
	playMode: PlayMode;
}

export interface Card {
	id: number;
	/** null while the card is face down */
	value: string | null;
	isFlipped: boolean;
	isMatched: boolean;
}

export interface PlayerConnection {
	playerId: string;
	gameId: string;
	lastHeartbeat: number;
}

export type DatabaseGame = {
	id: string;
	title: string;
	status: "finished";
	players: Player[];
	cardCount: number;
	createdAt: Date;
	startedAt: Date | null;
	finishedAt: Date | null;
	winnerId: string | null;
	gameScore: number;
	totalMoves: number;
};

export interface DashboardStatistics {
	highestScoreGame: DatabaseGame | null;
	gamesCount: number;
}
