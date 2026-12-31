export function formatDuration(
	startedAt: number | Date,
	finishedAt: number | Date,
): string {
	const milliseconds =
		new Date(finishedAt).getTime() - new Date(startedAt).getTime();
	// Server and client clocks can differ slightly
	const seconds = Math.max(0, Math.floor(milliseconds / 1000));
	const pad = (value: number) => value.toString().padStart(2, "0");

	return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}
