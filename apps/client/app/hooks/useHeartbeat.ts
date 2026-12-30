import { useEffect } from "react";
import type { Socket } from "socket.io-client";
import { getPlayerToken } from "@client/app/utils/player-token";

const HEARTBEAT_INTERVAL = 3000;

/**
 * Tells the server that this player is still on the game board. Stopping
 * (closed tab, navigation, lost connection) makes the server remove the player.
 */
const useHeartbeat = ({
	socket,
	gameId,
	playerId,
	isFinished,
}: {
	socket: Socket;
	gameId: string;
	playerId: string | null;
	isFinished: boolean;
}) => {
	useEffect(() => {
		if (!gameId || !playerId || isFinished) return;

		const sendHeartbeat = () => {
			// Don't let socket.io buffer stale heartbeats while offline
			if (socket.connected && getPlayerToken(playerId)) {
				const token = getPlayerToken(playerId);
				socket.emit("heartbeat", { gameId, playerId, token });
			}
		};

		const interval = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);
		// Timers are throttled in background tabs, server requests are not
		socket.on("heartbeat-request", sendHeartbeat);

		return () => {
			clearInterval(interval);
			socket.off("heartbeat-request", sendHeartbeat);
		};
	}, [socket, gameId, playerId, isFinished]);
};

export default useHeartbeat;
