import GameBoard from "./game-board";

export default async function Page({
	params,
}: {
	params: Promise<{ gameId: string }>;
}) {
	const { gameId } = await params;

	return (
		<div className="grid items-center min-h-screen gap-16 font-[family-name:var(--font-geist-sans)]">
			<GameBoard key={gameId} gameId={gameId} />
		</div>
	);
}
