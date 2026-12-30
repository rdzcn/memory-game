// Kept out of the URL so that sharing a game link doesn't share the seat
const storageKey = (playerId: string) => `memory-game:token:${playerId}`;

// Fallback for browsers that block storage, lasts until the next reload
const tokens = new Map<string, string>();

export function savePlayerToken(playerId: string, token: string): void {
	tokens.set(playerId, token);
	try {
		sessionStorage.setItem(storageKey(playerId), token);
	} catch {}
}

export function getPlayerToken(playerId: string): string | null {
	try {
		return (
			sessionStorage.getItem(storageKey(playerId)) ??
			tokens.get(playerId) ??
			null
		);
	} catch {
		return tokens.get(playerId) ?? null;
	}
}
