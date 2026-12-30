import crypto from "node:crypto";
import {
	CARD_VALUES,
	type Card,
	type GameState,
	type Player,
	type PlayMode,
} from "@memory-game/common";

type GameStatus = "waiting" | "playing" | "finished";

/** A card as the server knows it, including its secret value. */
interface BoardCard extends Card {
	value: string;
}

/** Everything needed to restore a game. Contains secrets, never send it out. */
export interface StoredGame
	extends Omit<GameState, "cards" | "flippedCards" | "lastFlippedCard"> {
	cards: BoardCard[];
	flippedCards: BoardCard[];
	lastFlippedCard?: BoardCard;
	playerTokens?: Record<string, string>;
}

const shuffle = <T>(items: readonly T[]): T[] => {
	const shuffled = [...items];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = crypto.randomInt(i + 1);
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled;
};

export class Game {
	private id: string;
	private players: Player[];
	private playerTokens = new Map<string, string>();
	private flippedCards: BoardCard[];
	private currentTurn: string;
	private status: GameStatus;
	private title: string;
	private cards: BoardCard[];
	private cardCount: number;
	private createdAt: number;
	private gameScore: number;
	private startedAt?: number;
	private finishedAt?: number;
	private lastFlippedCard?: BoardCard;
	private winner?: Player;
	private totalMoves: number;
	private playMode: PlayMode;

	constructor(
		title: string,
		cardCount: number,
		playMode: PlayMode,
		skipCardInit?: boolean,
	) {
		this.id = crypto.randomUUID(); // Generate unique game ID
		this.players = [];
		this.currentTurn = "";
		this.status = "waiting";
		this.cardCount = cardCount;
		this.title = title;
		this.flippedCards = [];
		this.cards = skipCardInit ? [] : this.initializeCards();
		this.lastFlippedCard = undefined;
		this.winner = undefined;
		this.createdAt = Date.now();
		this.startedAt = undefined;
		this.finishedAt = undefined;
		this.gameScore = 0;
		this.totalMoves = 0;
		this.playMode = playMode;
	}

	private initializeCards(): BoardCard[] {
		const values = shuffle(CARD_VALUES).slice(0, this.cardCount);

		// Ids are assigned after shuffling, otherwise they would reveal the pairs
		return shuffle([...values, ...values]).map((value, id) => ({
			id,
			value,
			isFlipped: false,
			isMatched: false,
		}));
	}

	public restoreState(state: StoredGame): void {
		// Restore basic properties
		this.id = state.id;
		this.players = state.players;
		this.playerTokens = new Map(Object.entries(state.playerTokens ?? {}));
		this.currentTurn = state.currentTurn;
		this.status = state.status;
		this.title = state.title;
		this.flippedCards = state.flippedCards;
		this.winner = state.winner;
		this.createdAt = state.createdAt;
		this.startedAt = state.startedAt;
		this.finishedAt = state.finishedAt;
		this.cardCount = state.cardCount;
		this.lastFlippedCard = state.lastFlippedCard;
		this.gameScore = state.gameScore;
		this.totalMoves = state.totalMoves;
		this.playMode = state.playMode;

		// If cards aren't in the saved state, initialize new ones
		if (state.cards && state.cards.length > 0) {
			this.cards = state.cards;
		} else {
			this.cards = this.initializeCards();
		}

		// Validate the restored state
		this.validateState();

		if (this.status === "waiting") {
			this.resetBoard();
		}

		// Deserialized cards are copies, point them back at the board
		const findCard = (card?: BoardCard) =>
			card && this.cards.find((c) => c.id === card.id);
		this.lastFlippedCard = findCard(this.lastFlippedCard);
		this.flippedCards = this.flippedCards
			.map(findCard)
			.filter((c): c is BoardCard => c !== undefined);
	}

	private validateState(): void {
		// Ensure we have valid players
		if (!Array.isArray(this.players)) {
			this.players = [];
		}

		// Ensure we have valid cards
		if (!Array.isArray(this.cards)) {
			this.cards = this.initializeCards();
		}

		// Ensure we have a valid current turn
		if (this.players.length > 0 && !this.currentTurn) {
			this.currentTurn = this.players[0].id;
		}

		// Ensure we have a valid status
		if (!["waiting", "playing", "finished"].includes(this.status)) {
			this.status = "waiting";
		}

		// Ensure we have a valid flippedCards array
		if (!Array.isArray(this.flippedCards)) {
			this.flippedCards = [];
		}
	}

	private calculateGameScore(): number {
		const startTime = this.startedAt || Date.now();
		const endTime = this.finishedAt || Date.now();
		const durationSec = (endTime - startTime) / 1000;

		const idealClicks = this.cardCount * 2;
		let idealTimeSec = 0;
		let difficultyMultiplier = 1;

		switch (this.cardCount) {
			case 12:
				difficultyMultiplier = 0.75;
				idealTimeSec = 50;
				break;
			case 16:
				difficultyMultiplier = 1.15;
				idealTimeSec = 110;
				break;
			case 24:
				difficultyMultiplier = 1.1;
				idealTimeSec = 180;
				break;
			default:
				throw new Error("Invalid number of pairs. Must be 12, 16, or 24.");
		}

		const maxTimeSec = idealTimeSec * 4;
		const maxClicks = idealClicks * 2.5;

		const timeScore = Math.max(0, 1 - durationSec / maxTimeSec);
		const clickScore = Math.max(
			0,
			1 - (this.totalMoves - idealClicks) / (maxClicks - idealClicks),
		);

		// Slightly weight click score more
		const baseScore = (timeScore * 0.4 + clickScore * 0.6) * 1000;

		const finalScore = Math.min(
			1000,
			Math.round(baseScore * difficultyMultiplier),
		);
		return finalScore;
	}

	private calculateMemoryGameScore() {
		const start = this.startedAt || Date.now();
		const end = this.finishedAt || Date.now();

		const elapsedTimeSeconds = (end - start) / 1000;

		let difficultyFactor = 0;
		let maxTimeAllowed = 0;

		switch (this.cardCount) {
			case 12:
				difficultyFactor = 0.7;
				maxTimeAllowed = 180; // 3 minutes
				break;
			case 16:
				difficultyFactor = 0.85;
				maxTimeAllowed = 300; // 5 minutes
				break;
			case 24:
				difficultyFactor = 1.0;
				maxTimeAllowed = 480; // 8 minutes
				break;
			default:
				throw new Error("Invalid number of pairs. Must be 12, 16, or 24.");
		}

		// Calculate time score component (0-500 points)
		const timeRatio = Math.min(elapsedTimeSeconds / maxTimeAllowed, 1);
		const timeScore = 500 * Math.max(1 - timeRatio, 0.1) * difficultyFactor;

		// Calculate efficiency score component (0-500 points)
		const minPossibleClicks = 2 * this.cardCount;
		const efficiencyRatio = Math.min(minPossibleClicks / this.totalMoves, 1);
		const efficiencyScore = 500 * efficiencyRatio * difficultyFactor;

		// Calculate final score (max 1000)
		const score = Math.min(timeScore + efficiencyScore, 1000);

		return Math.round(score);
	}

	/** Returns the player's id and secret token, or null if the game is full. */
	public addPlayer(name: string): { playerId: string; token: string } | null {
		if (this.status !== "waiting" || this.players.length >= 2) {
			return null;
		}

		const player = { id: crypto.randomUUID(), name, score: 0 };
		const token = crypto.randomUUID();
		this.players.push(player);
		this.playerTokens.set(player.id, token);

		// If this is the first player, set them as current turn
		if (this.players.length === 1) {
			this.currentTurn = player.id;
		}

		// If we now have 2 players, start the game
		if (this.players.length === 2 || this.playMode === "single-player") {
			this.startedAt = Date.now();
			this.status = "playing";
		}

		return { playerId: player.id, token };
	}

	/** Player ids are public, only the token proves who is sending. */
	public isAuthorized(playerId: string, token: string): boolean {
		return (
			typeof token === "string" && this.playerTokens.get(playerId) === token
		);
	}

	public removePlayer(playerId: string): boolean {
		// Finished games keep their players, they are part of the result
		if (
			this.status === "finished" ||
			!this.players.some((p) => p.id === playerId)
		) {
			return false;
		}

		this.players = this.players.filter((p) => p.id !== playerId);
		this.playerTokens.delete(playerId);
		this.status = "waiting";
		this.resetBoard();
		return true;
	}

	public flipCard({ playerId, id }: { playerId: string; id: number }): boolean {
		const cardIndex = this.cards.findIndex((card) => card.id === id);

		if (cardIndex === -1) {
			return false; // Card not found
		}

		// Validation checks
		if (
			this.status !== "playing" ||
			this.currentTurn !== playerId ||
			this.flippedCards.length >= 2 || // Waiting for the turn to switch
			this.cards[cardIndex].isFlipped ||
			this.cards[cardIndex].isMatched
		) {
			return false;
		}

		const card = this.cards[cardIndex];
		card.isFlipped = true;
		this.flippedCards.push(card);
		this.totalMoves++;

		// If this is the first card flipped
		if (!this.lastFlippedCard) {
			this.lastFlippedCard = card;
			return true;
		}

		// This is the second card
		// Check if it's a match
		if (this.lastFlippedCard.value === card.value) {
			// Match found!
			card.isMatched = true;
			this.lastFlippedCard.isMatched = true;

			// Update score for current player
			const currentPlayer = this.players.find((p) => p.id === playerId);
			if (currentPlayer) {
				currentPlayer.score += 1;
			}

			this.flippedCards = [];

			// Check if game is finished
			if (this.cards.every((c) => c.isMatched)) {
				this.status = "finished";
				this.finishedAt = Date.now();
				const topScore = Math.max(...this.players.map((p) => p.score));
				const leaders = this.players.filter((p) => p.score === topScore);
				this.winner = leaders.length === 1 ? leaders[0] : undefined;
				this.gameScore = this.calculateGameScore();
			}
		}
		this.lastFlippedCard = undefined;
		return true;
	}

	switchTurn(playerId: string): boolean {
		// Only valid while two unmatched cards are face up
		if (
			this.status !== "playing" ||
			this.currentTurn !== playerId ||
			this.flippedCards.length !== 2
		) {
			return false;
		}

		const currentPlayerIndex = this.players.findIndex(
			(p) => p.id === this.currentTurn,
		);
		const nextPlayerIndex = (currentPlayerIndex + 1) % this.players.length;
		this.currentTurn = this.players[nextPlayerIndex].id;
		const flippedCardIds = this.flippedCards.map((c) => c.id);
		for (const card of this.cards) {
			if (flippedCardIds.includes(card.id)) {
				card.isFlipped = false;
			}
		}
		this.flippedCards = [];
		return true;
	}

	private resetBoard(): void {
		this.cards = this.initializeCards();
		this.flippedCards = [];
		this.lastFlippedCard = undefined;
		this.winner = undefined;
		this.startedAt = undefined;
		this.finishedAt = undefined;
		this.totalMoves = 0;
		this.gameScore = 0;
		this.currentTurn = this.players[0]?.id ?? "";
		for (const player of this.players) {
			player.score = 0;
		}
	}

	/** The public state, values of face-down cards are hidden. */
	public getState(): GameState {
		return {
			...this.getSharedState(),
			cards: this.cards.map((card) =>
				card.isFlipped || card.isMatched ? card : { ...card, value: null },
			),
			flippedCards: this.flippedCards,
			lastFlippedCard: this.lastFlippedCard,
		};
	}

	/** The complete state for persistence, must never reach a client. */
	public serialize(): StoredGame {
		return {
			...this.getSharedState(),
			cards: this.cards,
			flippedCards: this.flippedCards,
			lastFlippedCard: this.lastFlippedCard,
			playerTokens: Object.fromEntries(this.playerTokens),
		};
	}

	private getSharedState() {
		return {
			id: this.id,
			players: this.players,
			currentTurn: this.currentTurn,
			status: this.status,
			winner: this.winner,
			title: this.title,
			cardCount: this.cardCount,
			createdAt: this.createdAt,
			startedAt: this.startedAt,
			finishedAt: this.finishedAt,
			totalMoves: this.totalMoves,
			gameScore: this.gameScore,
			playMode: this.playMode,
		};
	}

	public getId(): string {
		return this.id;
	}
}
