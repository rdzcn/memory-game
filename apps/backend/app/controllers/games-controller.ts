import fs from "node:fs";
import path from "node:path";
import { Game, type StoredGame } from "../game";
import type {
	CreateGameData,
	GameState,
	JoinGameData,
	PlayerCredentials,
} from "@memory-game/common";

const DATA_DIR =
	process.env.DATA_DIR || path.resolve(__dirname, "../../data");
const GAMES_FILE = path.join(DATA_DIR, "games.json");
const MAX_FINISHED_GAMES = 50;

export const readGames = (): Record<string, StoredGame> => {
	try {
		if (!fs.existsSync(GAMES_FILE)) return {};
		const data = fs.readFileSync(GAMES_FILE, "utf8");
		return data ? JSON.parse(data) : {};
	} catch (error) {
		console.error("Error reading games file:", error);
		return {};
	}
};

export const writeGames = (games: Record<string, StoredGame>) => {
	try {
		fs.mkdirSync(DATA_DIR, { recursive: true });
		// Write and rename so a crash can't leave a truncated file behind
		const tempFile = `${GAMES_FILE}.tmp`;
		fs.writeFileSync(tempFile, JSON.stringify(games));
		fs.renameSync(tempFile, GAMES_FILE);
	} catch (error) {
		console.error("Error writing to file:", error);
	}
};

class GamesController {
	private games: Map<string, Game> = new Map();

	constructor() {
		for (const [gameId, gameState] of Object.entries(readGames())) {
			// Abandoned games have nobody left who could time out
			if (gameState.status !== "finished" && !gameState.players?.length) {
				continue;
			}

			const game = new Game(
				gameState.title,
				gameState.cardCount,
				gameState.playMode,
				true,
			);
			game.restoreState(gameState);
			this.games.set(gameId, game);
		}
	}

	createGame({
		gameTitle,
		username,
		cardCount,
		playMode,
	}: CreateGameData): PlayerCredentials {
		const game = new Game(gameTitle, cardCount, playMode);
		this.games.set(game.getId(), game);
		return this.addPlayer(game, username) as PlayerCredentials;
	}

	joinGame({ gameId, username }: JoinGameData): PlayerCredentials | null {
		const game = this.games.get(gameId);
		return game ? this.addPlayer(game, username) : null;
	}

	private addPlayer(game: Game, username: string): PlayerCredentials | null {
		const credentials = game.addPlayer(username);
		if (!credentials) return null;

		this.saveGames();
		return { gameId: game.getId(), ...credentials };
	}

	getGames(): GameState[] {
		return Array.from(this.games.values(), (game) => game.getState());
	}

	getGame(gameId: string): Game | undefined {
		return this.games.get(gameId);
	}

	/** Returns whether the player was removed, and the game if it still exists. */
	leaveGame({ gameId, playerId }: { gameId: string; playerId: string }): {
		removed: boolean;
		game: GameState | null;
	} {
		const game = this.games.get(gameId);
		if (!game) {
			return { removed: false, game: null };
		}

		if (!game.removePlayer(playerId)) {
			return { removed: false, game: game.getState() };
		}

		const isEmpty = game.getState().players.length === 0;
		if (isEmpty) {
			this.games.delete(gameId);
		}

		this.saveGames();
		return { removed: true, game: isEmpty ? null : game.getState() };
	}

	/** Returns the new state, or null if the move was rejected. */
	flipCard({
		gameId,
		id,
		playerId,
	}: {
		gameId: string;
		id: number;
		playerId: string;
	}): GameState | null {
		const game = this.games.get(gameId);
		if (!game?.flipCard({ id, playerId })) {
			return null;
		}

		const state = game.getState();
		if (state.status === "finished") {
			this.pruneFinishedGames();
		}
		this.saveGames();
		return state;
	}

	/** Returns the new state, or null if there was no turn to switch. */
	switchTurn({
		gameId,
		playerId,
	}: {
		gameId: string;
		playerId: string;
	}): GameState | null {
		const game = this.games.get(gameId);
		if (!game?.switchTurn(playerId)) {
			return null;
		}

		this.saveGames();
		return game.getState();
	}

	private pruneFinishedGames() {
		const outdated = this.getGames()
			.filter((game) => game.status === "finished")
			.sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
			.slice(MAX_FINISHED_GAMES);

		for (const { id } of outdated) {
			this.games.delete(id);
		}
	}

	private saveGames() {
		writeGames(
			Object.fromEntries(
				Array.from(this.games, ([id, game]) => [id, game.serialize()]),
			),
		);
	}
}

export default GamesController;
