import type { PlayMode } from "./game-types";

export type CreateGameData = {
	username: string;
	gameTitle: string;
	cardCount: number;
	playMode: PlayMode;
};

/** Identifies a player. The token is secret and only known to that player. */
export type PlayerCredentials = {
	gameId: string;
	playerId: string;
	token: string;
};

export type JoinGameData = {
	gameId: string;
	username: string;
};

export type LeaveGameData = PlayerCredentials;

export type FlipCardData = PlayerCredentials & { id: number };

export type SwitchTurnData = PlayerCredentials;

export type WatchGameData = {
	gameId: string;
};

export type RegisterSocketData = PlayerCredentials;

export type UnregisterSocketData = {
	gameId: string;
};

export type HeartbeatData = PlayerCredentials;

export type RequestGameStateData = {
	gameId: string;
};
