import type { PlayerConnection } from "@memory-game/common";

interface HeartbeatOptions {
	/** Asks the players of a game to answer with a heartbeat. */
	requestHeartbeat: (gameId: string) => void;
	onTimeout: (connection: PlayerConnection) => void;
	intervalMs?: number;
	timeoutMs?: number;
}

/**
 * Tracks the liveness of every player in an unfinished game. A player who is
 * silent for longer than the timeout (tab closed, network lost, navigated away)
 * is reported once through onTimeout. The timeout doubles as the grace period
 * for page reloads and short reconnects.
 */
export class HeartbeatManager {
	private readonly connections = new Map<string, PlayerConnection>();
	private readonly intervalId: NodeJS.Timeout;
	private readonly timeoutMs: number;

	constructor(private readonly options: HeartbeatOptions) {
		this.timeoutMs = options.timeoutMs ?? 15_000;
		this.intervalId = setInterval(
			() => this.checkConnections(),
			options.intervalMs ?? 3_000,
		);
	}

	recordHeartbeat(gameId: string, playerId: string): void {
		this.connections.set(playerId, {
			gameId,
			playerId,
			lastHeartbeat: Date.now(),
		});
	}

	removePlayer(playerId: string): void {
		this.connections.delete(playerId);
	}

	removeGame(gameId: string): void {
		for (const { playerId, gameId: id } of this.connections.values()) {
			if (id === gameId) this.connections.delete(playerId);
		}
	}

	stop(): void {
		clearInterval(this.intervalId);
	}

	private checkConnections(): void {
		const now = Date.now();
		const activeGames = new Set<string>();

		for (const connection of this.connections.values()) {
			if (now - connection.lastHeartbeat < this.timeoutMs) {
				activeGames.add(connection.gameId);
				continue;
			}
			console.log(`Player ${connection.playerId} timed out`);
			this.connections.delete(connection.playerId);
			this.options.onTimeout(connection);
		}

		// Browsers throttle timers in background tabs but not socket messages,
		// so asking keeps hidden tabs alive
		for (const gameId of activeGames) {
			this.options.requestHeartbeat(gameId);
		}
	}
}
