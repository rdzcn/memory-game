import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { after, afterEach, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import type { GameState, PlayerCredentials } from "@memory-game/common";
import { Server } from "socket.io";
import { io as connect, type Socket } from "socket.io-client";

// Must be set up before the app modules load: never touch real data or the DB
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "memory-game-"));
process.env.DATA_DIR = DATA_DIR;
const savedGames: GameState[] = [];
let databaseDown = false;
const query = async <T>(result: () => T) => {
	if (databaseDown) throw new Error("database down");
	return result();
};
require.cache[require.resolve("@memory-game/database")] = {
	exports: {
		saveGame: (game: GameState) => query(() => savedGames.push(game)),
		getHighestScoreGame: () => query(() => savedGames[0] ?? null),
		getTotalGamesCount: () => query(() => savedGames.length),
	},
} as NodeJS.Module;

const TIMEOUT = 300;
const sockets: Socket[] = [];
let io: Server;
let port: number;
let stop: () => void;

const boot = () => {
	const { default: GamesController } =
		require("../app/controllers/games-controller") as typeof import("../app/controllers/games-controller");
	const { GameEventHandler } =
		require("../app/server/game-event-handler") as typeof import("../app/server/game-event-handler");
	const server = createServer();
	io = new Server(server);
	const handler = new GameEventHandler(io, new GamesController(), {
		intervalMs: 50,
		timeoutMs: TIMEOUT,
	});
	io.on("connection", (socket) => handler.handleConnection(socket));
	stop = () => {
		handler.stop();
		io.close();
	};
	return new Promise<void>((resolve) =>
		server.listen(0, () => {
			port = (server.address() as AddressInfo).port;
			resolve();
		}),
	);
};

const once = <T>(socket: Socket, event: string) =>
	new Promise<T>((resolve, reject) => {
		const timer = setTimeout(
			() => reject(new Error(`No "${event}" received`)),
			2000,
		);
		socket.once(event, (data: T) => {
			clearTimeout(timer);
			resolve(data);
		});
	});

const client = async () => {
	const socket = connect(`http://localhost:${port}`, {
		transports: ["websocket"],
		forceNew: true,
		reconnection: false,
	});
	sockets.push(socket);
	await once(socket, "connect");
	return socket;
};

const listGames = async (socket: Socket) => {
	await sleep(50); // Let earlier broadcasts arrive first
	const games = once<GameState[]>(socket, "games");
	socket.emit("get-games");
	return games;
};

const create = async (socket: Socket, playMode = "multi-player") => {
	const created = once<PlayerCredentials>(socket, "game-created");
	socket.emit("create-game", {
		username: "Ash",
		gameTitle: "Test",
		cardCount: 12,
		playMode,
	});
	return created;
};

const join = async (socket: Socket, gameId: string) => {
	const joined = once<PlayerCredentials>(socket, "player-joined");
	socket.emit("join-game", { gameId, username: "Misty" });
	return joined;
};

/** Answers server requests only, like a throttled background tab. */
const stayAlive = (socket: Socket, player: PlayerCredentials) =>
	socket.on("heartbeat-request", () => socket.emit("heartbeat", player));

const storedGames = () =>
	JSON.parse(fs.readFileSync(path.join(DATA_DIR, "games.json"), "utf8"));

/** Reads the solution from disk, clients don't get to see it. */
const pairsOf = (gameId: string) => {
	const pairs = new Map<string, number[]>();
	for (const { id, value } of storedGames()[gameId].cards) {
		pairs.set(value, [...(pairs.get(value) ?? []), id]);
	}
	return [...pairs.values()];
};

const finish = async (socket: Socket) => {
	const player = await create(socket, "single-player");
	for (const id of pairsOf(player.gameId).flat()) {
		socket.emit("flip-card", { ...player, id });
	}
	await sleep(50);
	return player;
};

const findGame = async (socket: Socket, gameId: string) =>
	(await listGames(socket)).find(({ id }) => id === gameId);

before(boot);
afterEach(() => {
	databaseDown = false;
	for (const socket of sockets.splice(0)) socket.close();
});
after(() => {
	stop();
	fs.rmSync(DATA_DIR, { recursive: true });
});

test("deletes the game when both players leave", async () => {
	const [a, b] = [await client(), await client()];
	const ash = await create(a);
	const misty = await join(b, ash.gameId);

	a.emit("leave-game", ash);
	b.emit("leave-game", misty);

	assert.equal(await findGame(a, ash.gameId), undefined);
	assert.ok(!(ash.gameId in storedGames()));
});

test("deletes the game when both players vanish, even after another game finished", async () => {
	const [a, b, observer] = [await client(), await client(), await client()];
	await finish(observer);
	const { gameId } = await create(a);
	await join(b, gameId);

	a.close();
	b.close();
	await sleep(TIMEOUT + 150);

	assert.equal(await findGame(observer, gameId), undefined);
	assert.ok(!(gameId in storedGames()));
});

test("resets the board for the remaining player when one vanishes", async () => {
	const [a, b] = [await client(), await client()];
	const ash = await create(a);
	const misty = await join(b, ash.gameId);
	stayAlive(b, misty);
	a.emit("flip-card", { ...ash, id: 0 });
	await sleep(50);

	a.close();
	await sleep(TIMEOUT + 150);

	const state = await findGame(b, ash.gameId);
	assert.equal(state?.status, "waiting");
	assert.equal(state?.currentTurn, misty.playerId);
	assert.equal(state?.totalMoves, 0);
	assert.ok(state?.cards.every((card) => !card.isFlipped));
});

test("keeps a player who reconnects within the timeout", async () => {
	const a = await client();
	const ash = await create(a);
	a.close();

	const reloaded = await client();
	stayAlive(reloaded, ash);
	reloaded.emit("register-socket", ash);
	await sleep(TIMEOUT * 2);

	assert.ok(await findGame(reloaded, ash.gameId));
});

test("keeps the finished game and its result after the player left", async () => {
	const a = await client();
	const ash = await finish(a);
	a.emit("leave-game", ash);

	const state = await findGame(a, ash.gameId);
	assert.equal(state?.status, "finished");
	assert.equal(state?.winner?.id, ash.playerId);
	const saved = savedGames.find(({ id }) => id === ash.gameId);
	assert.ok(saved?.cards.every(({ value }) => value));
	assert.ok(!JSON.stringify(saved).includes(ash.token));
});

test("rejects a third player and joining missing games", async () => {
	const [a, b, c] = [await client(), await client(), await client()];
	const { gameId } = await create(a);
	await join(b, gameId);

	for (const id of [gameId, "missing"]) {
		const error = once<{ message: string }>(c, "error");
		c.emit("join-game", { gameId: id, username: "Brock" });
		assert.match((await error).message, /no longer available/);
	}
});

test("allows only two open cards and one turn switch per mismatch", async () => {
	const [a, b] = [await client(), await client()];
	const ash = await create(a);
	const misty = await join(b, ash.gameId);
	const [first, second, third] = pairsOf(ash.gameId).map(([id]) => id);

	for (const id of [first, second, third]) {
		a.emit("flip-card", { ...ash, id });
	}
	a.emit("switch-turn", ash);
	a.emit("switch-turn", ash);

	const state = await findGame(a, ash.gameId);
	assert.equal(state?.totalMoves, 2);
	assert.equal(state?.currentTurn, misty.playerId);
});

test("never sends face-down values or tokens to other clients", async () => {
	const [a, b, watcher] = [await client(), await client(), await client()];
	const received: unknown[] = [];
	const states: GameState[] = [];
	watcher.onAny((_event, data) => received.push(data));
	for (const socket of [a, b, watcher]) {
		socket.onAny((_event, data) => {
			for (const item of [data].flat()) {
				if (item?.cards) states.push(item);
			}
		});
	}

	const ash = await create(a);
	watcher.emit("watch-game", { gameId: ash.gameId });
	const misty = await join(b, ash.gameId);
	const [first, second] = pairsOf(ash.gameId).map(([id]) => id);
	a.emit("flip-card", { ...ash, id: first });
	a.emit("flip-card", { ...ash, id: second });
	a.emit("switch-turn", ash);
	watcher.emit("request-game-state", { gameId: ash.gameId });
	await sleep(100);

	assert.ok(states.some(({ cards }) => cards.some(({ value }) => value)));
	for (const card of states.flatMap(({ cards }) => cards)) {
		if (!card.isFlipped && !card.isMatched) assert.equal(card.value, null);
	}
	const traffic = JSON.stringify(received);
	assert.ok(traffic.includes(ash.playerId));
	assert.ok(!traffic.includes(ash.token));
	assert.ok(!traffic.includes(misty.token));
});

test("card ids don't reveal the pairs", async () => {
	const a = await client();
	const { gameId } = await create(a);
	const neighbours = pairsOf(gameId).filter(
		([x, y]) => Math.floor(x / 2) === Math.floor(y / 2),
	);
	assert.ok(neighbours.length < 12);
});

test("rejects actions without the player's token", async () => {
	const [a, b] = [await client(), await client()];
	const ash = await create(a);
	const misty = await join(b, ash.gameId);
	const [first, second] = pairsOf(ash.gameId).map(([id]) => id);
	const { gameId, playerId } = ash;

	for (const token of [undefined, null, "", "wrong", misty.token]) {
		const forged = { gameId, playerId, token };
		b.emit("flip-card", { ...forged, id: first });
		b.emit("leave-game", forged);
		const rejected = once<{ gameId: string }>(b, "game-not-found");
		b.emit("register-socket", forged);
		assert.equal((await rejected).gameId, gameId);
	}
	// Unknown ids must not match a missing token
	b.emit("leave-game", { gameId, playerId: "constructor" });

	a.emit("flip-card", { ...ash, id: first });
	a.emit("flip-card", { ...ash, id: second });
	await sleep(50);
	b.emit("switch-turn", { gameId, playerId, token: misty.token });
	b.emit("switch-turn", misty);

	const state = await findGame(a, gameId);
	assert.equal(state?.players.length, 2);
	assert.equal(state?.totalMoves, 2);
	assert.equal(state?.currentTurn, playerId);
});

test("survives malformed payloads and a database outage", async () => {
	const a = await client();
	databaseDown = true;
	for (const event of [
		"create-game",
		"join-game",
		"leave-game",
		"flip-card",
		"switch-turn",
		"heartbeat",
		"register-socket",
		"get-dashboard-statistics",
	]) {
		a.emit(event);
		a.emit(event, null);
	}
	await finish(a);
	assert.ok(Array.isArray(await listGames(a)));
});

test("restores running games after a restart and times out absent players", async () => {
	const a = await client();
	const ash = await create(a, "single-player");
	const pairs = pairsOf(ash.gameId);
	a.emit("flip-card", { ...ash, id: pairs[0][0] });
	await sleep(50);
	stop();
	await boot();

	const b = await client();
	stayAlive(b, ash);
	b.emit("register-socket", ash);
	for (const id of pairs.flat().slice(1)) {
		b.emit("flip-card", { ...ash, id });
	}
	assert.equal((await findGame(b, ash.gameId))?.status, "finished");

	const { gameId } = await create(b);
	stop();
	await boot();
	const c = await client();
	assert.ok(await findGame(c, gameId));
	await sleep(TIMEOUT + 150);
	assert.equal(await findGame(c, gameId), undefined);
});
