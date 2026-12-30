import type { Server, Socket } from "socket.io";
import type GamesController from "../controllers/games-controller";
import { HeartbeatManager } from "./heartbeat";
import {
	getHighestScoreGame,
	getTotalGamesCount,
	saveGame,
} from "@memory-game/database";
import type {
	CreateGameData,
	FlipCardData,
	GameState,
	HeartbeatData,
	JoinGameData,
	LeaveGameData,
	PlayerCredentials,
	RegisterSocketData,
	RequestGameStateData,
	SwitchTurnData,
	UnregisterSocketData,
	WatchGameData,
} from "@memory-game/common";

const CARD_COUNTS = [12, 16, 24];
const PLAY_MODES = ["single-player", "multi-player"];
const MAX_NAME_LENGTH = 50;

const cleanName = (value: unknown): string =>
	typeof value === "string" ? value.trim().slice(0, MAX_NAME_LENGTH) : "";

export class GameEventHandler {
	private heartbeatManager: HeartbeatManager;

	constructor(
		private io: Server,
		private gameController: GamesController,
		heartbeatOptions: { intervalMs?: number; timeoutMs?: number } = {},
	) {
		this.heartbeatManager = new HeartbeatManager({
			...heartbeatOptions,
			requestHeartbeat: (gameId) =>
				this.io.to(gameId).emit("heartbeat-request"),
			onTimeout: ({ gameId, playerId }) => this.removePlayer(gameId, playerId),
		});

		// Players of restored games have to check in again or time out
		for (const game of this.gameController.getGames()) {
			if (game.status === "finished") continue;
			for (const player of game.players) {
				this.heartbeatManager.recordHeartbeat(game.id, player.id);
			}
		}
	}

	handleConnection(socket: Socket): void {
		// An uncaught error in a listener would take down the whole server
		const on = <T>(
			event: string,
			handler: (data: T) => void | Promise<void>,
		) => {
			socket.on(event, async (data?: T) => {
				try {
					await handler((data ?? {}) as T);
				} catch (error) {
					console.error(`Error handling "${event}":`, error);
				}
			});
		};

		on("get-games", () => this.handleGetGames(socket));
		on<CreateGameData>("create-game", (data) =>
			this.handleCreateGame(socket, data),
		);
		on<JoinGameData>("join-game", (data) => this.handleJoinGame(socket, data));
		on<LeaveGameData>("leave-game", (data) =>
			this.handleLeaveGame(socket, data),
		);
		on<RegisterSocketData>("register-socket", (data) =>
			this.handleRegisterSocket(socket, data),
		);
		on<UnregisterSocketData>("unregister-socket", ({ gameId }) =>
			socket.leave(gameId),
		);
		on<HeartbeatData>("heartbeat", (data) => {
			this.handleHeartbeat(socket, data);
		});
		on<FlipCardData>("flip-card", (data) => this.handleFlipCard(data));
		on<SwitchTurnData>("switch-turn", (data) => this.handleSwitchTurn(data));
		on<WatchGameData>("watch-game", (data) =>
			this.handleWatchGame(socket, data),
		);
		on<RequestGameStateData>("request-game-state", (data) =>
			this.handleRequestGameState(socket, data),
		);
		on("get-dashboard-statistics", () => this.sendDashboardStatistics(socket));
	}

	stop(): void {
		this.heartbeatManager.stop();
	}

	private broadcastGames(): void {
		this.io.emit("games", this.gameController.getGames());
	}

	private handleGetGames(socket: Socket): void {
		socket.emit("games", this.gameController.getGames());
		socket.emit("user-count", { count: this.io.of("/").sockets.size });
	}

	private handleCreateGame(
		socket: Socket,
		{ username, gameTitle, cardCount = 12, playMode }: CreateGameData,
	): void {
		const name = cleanName(username);
		const title = cleanName(gameTitle);

		if (
			!name ||
			!title ||
			!CARD_COUNTS.includes(cardCount) ||
			!PLAY_MODES.includes(playMode)
		) {
			socket.emit("error", { message: "Invalid game settings" });
			return;
		}

		const credentials = this.gameController.createGame({
			username: name,
			gameTitle: title,
			cardCount,
			playMode,
		});
		const { gameId, playerId } = credentials;

		socket.join(gameId);
		this.heartbeatManager.recordHeartbeat(gameId, playerId);

		// Contains the secret token, only the creator may receive it
		socket.emit("game-created", credentials);
		this.broadcastGames();
	}

	private handleJoinGame(
		socket: Socket,
		{ gameId, username }: JoinGameData,
	): void {
		const name = cleanName(username);
		if (!name) {
			socket.emit("error", { message: "Username is required" });
			return;
		}

		const credentials = this.gameController.joinGame({
			gameId,
			username: name,
		});

		if (!credentials) {
			socket.emit("error", { message: "This game is no longer available" });
			this.handleGetGames(socket);
			return;
		}

		socket.join(gameId);
		this.heartbeatManager.recordHeartbeat(gameId, credentials.playerId);

		socket.emit("player-joined", credentials);
		this.io
			.to(gameId)
			.emit("game-updated", this.gameController.getGame(gameId)?.getState());
		this.broadcastGames();
	}

	private handleLeaveGame(
		socket: Socket,
		credentials: LeaveGameData,
	): void {
		const { gameId, playerId } = credentials;
		socket.leave(gameId);
		if (this.isAuthorized(credentials)) {
			this.removePlayer(gameId, playerId);
		}
	}

	/** Shared by explicit leaves and heartbeat timeouts. */
	private removePlayer(gameId: string, playerId: string): void {
		const { removed, game } = this.gameController.leaveGame({
			gameId,
			playerId,
		});
		if (!removed) return;

		this.heartbeatManager.removePlayer(playerId);

		if (game) {
			this.io.to(gameId).emit("game-updated", game);
		} else {
			console.log(`Game ${gameId} deleted, no players left`);
			this.io.to(gameId).emit("game-not-found", { gameId });
			this.io.in(gameId).socketsLeave(gameId);
		}
		this.broadcastGames();
	}

	private async handleFlipCard(data: FlipCardData): Promise<void> {
		if (!this.isAuthorized(data)) return;

		const { gameId, playerId, id } = data;
		const game = this.gameController.flipCard({ gameId, id, playerId });
		if (!game) return;

		this.io.to(gameId).emit("game-updated", game);

		if (game.status === "finished") {
			this.heartbeatManager.removeGame(gameId);
			this.broadcastGames();
			await this.persistFinishedGame(game);
		}
	}

	private async persistFinishedGame(game: GameState): Promise<void> {
		await saveGame(game);
		await this.sendDashboardStatistics(this.io);
	}

	private handleSwitchTurn(data: SwitchTurnData): void {
		if (!this.isAuthorized(data)) return;

		const { gameId, playerId } = data;
		const game = this.gameController.switchTurn({ gameId, playerId });
		if (game) {
			this.io.to(gameId).emit("turn-switched", game);
		}
	}

	private handleWatchGame(socket: Socket, { gameId }: WatchGameData): void {
		if (!this.gameController.getGame(gameId)) {
			socket.emit("game-not-found", { gameId });
			return;
		}
		socket.join(gameId);
	}

	private handleRequestGameState(
		socket: Socket,
		{ gameId }: RequestGameStateData,
	): void {
		const game = this.gameController.getGame(gameId);
		if (game) {
			socket.emit("game-state", game.getState());
		} else {
			socket.emit("game-not-found", { gameId });
		}
	}

	private handleRegisterSocket(
		socket: Socket,
		credentials: RegisterSocketData,
	): void {
		if (this.handleHeartbeat(socket, credentials)) {
			socket.join(credentials.gameId);
			this.handleRequestGameState(socket, credentials);
		}
	}

	private isAuthorized({ gameId, playerId, token }: PlayerCredentials) {
		const game = this.gameController.getGame(gameId);
		return game?.isAuthorized(playerId, token) ?? false;
	}

	/** Returns false if the sender is not (or no longer) this player. */
	private handleHeartbeat(socket: Socket, credentials: HeartbeatData): boolean {
		const { gameId, playerId } = credentials;
		if (!this.isAuthorized(credentials)) {
			socket.emit("game-not-found", { gameId });
			return false;
		}
		const game = this.gameController.getGame(gameId);
		if (game?.getState().status !== "finished") {
			this.heartbeatManager.recordHeartbeat(gameId, playerId);
		}
		return true;
	}

	private async sendDashboardStatistics(target: Server | Socket) {
		const [highestScoreGame, gamesCount] = await Promise.all([
			getHighestScoreGame(),
			getTotalGamesCount(),
		]);
		target.emit("dashboard-statistics", { highestScoreGame, gamesCount });
	}
}
