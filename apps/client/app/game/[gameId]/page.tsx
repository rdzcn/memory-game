import GameBoard from "./game-board";

export default async function Page({
	params,
}: {
	params: Promise<{ gameId: string }>;
}) {
	const { gameId } = await params;

	return <GameBoard key={gameId} gameId={gameId} />;
}
