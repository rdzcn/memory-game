"use client";

import { useEffect, useState } from "react";
import socket from "@client/requests/socketHandler";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@client/components/ui/tabs";
import type { DashboardStatistics, GameState } from "@memory-game/common";
import { GameCard } from "./components/game-card";
import { Gamepad2 } from "lucide-react";
import DashboardStats from "./components/dashboard-stats";

export default function Home() {
	const [games, setGames] = useState<GameState[]>([]);
	const [onlineUsers, setOnlineUsers] = useState(0);
	const [dashboardStatistics, setDashboardStatistics] = useState<DashboardStatistics | null>(null);

	useEffect(() => {
		const handleUserCount = ({ count }: { count: number }) => setOnlineUsers(count);
		const requestData = () => {
			socket.emit("get-games");
			socket.emit("get-dashboard-statistics");
		};

		socket.on("dashboard-statistics", setDashboardStatistics);
		socket.on("games", setGames);
		socket.on("user-count", handleUserCount);
		socket.on("connect", requestData);
		if (socket.connected) {
			requestData();
		}

		return () => {
			socket.off("dashboard-statistics", setDashboardStatistics);
			socket.off("games", setGames);
			socket.off("user-count", handleUserCount);
			socket.off("connect", requestData);
		};
	}, []);

	return (
		<div className="min-h-screen bg-gradient-to-b from-purple-50 to-white">
			<div className="container py-4 md:py-8 px-4 md:px-8 ">
				<header className="mb-8 text-center">
					<div className="flex items-center justify-center mb-2">
						<Gamepad2 className="h-10 w-10 text-purple-600 mr-2" />
						<h1 className="text-4xl font-bold text-purple-600">Memory Game Central</h1>
					</div>
					<p className="text-lg text-purple-400">Fun memory games for kids!</p>
				</header>
				<div className="flex flex-col md:flex-row md:justify-between items-center mb-6 gap-4">
					<DashboardStats onlineUsers={onlineUsers} dashboardStatistics={dashboardStatistics} />
				</div>
				<Tabs defaultValue="all" className="mb-6">
					<TabsList className="bg-purple-100">
						<TabsTrigger value="all" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">
							All Games
						</TabsTrigger>
						<TabsTrigger value="progress" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">
							In Progress
						</TabsTrigger>
						<TabsTrigger value="finished" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">
							Finished
						</TabsTrigger>
					</TabsList>

					<TabsContent value="all" className="mt-4">
						<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
							{games.map((game) => (
								<GameCard key={game.id} game={game} />
							))}
						</div>
					</TabsContent>

					<TabsContent value="progress" className="mt-4">
						<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
							{games
								.filter((g) => g.status === "waiting" || g.status === "playing")
								.map((game) => (
									<GameCard key={game.id} game={game} />
								))}
						</div>
					</TabsContent>

					<TabsContent value="finished" className="mt-4">
						<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
							{games
								.filter((g) => g.status === "finished")
								.map((game) => (
									<GameCard key={game.id} game={game} />
								))}
						</div>
					</TabsContent>
				</Tabs>
			</div>
		</div>
	)
}
