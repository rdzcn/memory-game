"use client";

import { useEffect, useState } from "react";
import socket from "@client/requests/socketHandler";
import { Badge } from "@client/components/ui/badge";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@client/components/ui/tabs";
import type { DashboardStatistics, GameState } from "@memory-game/common";
import CreateGameDialog from "./components/create-game-dialog";
import DashboardStats from "./components/dashboard-stats";
import { GameCard } from "./components/game-card";
import { PageHeader } from "./components/page-header";

type Filter = "all" | "progress" | "finished";

export default function Home() {
	const [games, setGames] = useState<GameState[]>([]);
	const [filter, setFilter] = useState<Filter>("all");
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

	const visibleGames = games
		.filter(
			({ status }) =>
				filter === "all" || (filter === "finished") === (status === "finished"),
		)
		.sort((a, b) => b.createdAt - a.createdAt);

	return (
		<div className="min-h-screen">
			<PageHeader
				title="Memory Game Central"
				subtitle="Fun memory games for kids!"
			>
				<CreateGameDialog />
			</PageHeader>
			<main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
				<DashboardStats
					onlineUsers={onlineUsers}
					dashboardStatistics={dashboardStatistics}
				/>
				<Tabs
					value={filter}
					onValueChange={(value) => setFilter(value as Filter)}
					className="mt-10"
				>
					<div className="mb-6 flex flex-wrap items-center justify-between gap-4">
						<h2 className="flex items-center gap-2 font-display text-lg font-bold">
							Recent Matches
							<Badge
								variant="secondary"
								className="min-w-[26px] justify-center font-sans"
							>
								{visibleGames.length}
							</Badge>
						</h2>
						<TabsList>
							<TabsTrigger value="all">All Games</TabsTrigger>
							<TabsTrigger value="progress">In Progress</TabsTrigger>
							<TabsTrigger value="finished">Finished</TabsTrigger>
						</TabsList>
					</div>
					<TabsContent value={filter} className="mt-0">
						{visibleGames.length > 0 ? (
							<div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
								{visibleGames.map((game) => (
									<GameCard key={game.id} game={game} />
								))}
							</div>
						) : (
							<p className="rounded-xl border-2 border-dashed border-divider px-6 py-16 text-center text-muted-foreground">
								No games here yet. Create one to get started!
							</p>
						)}
					</TabsContent>
				</Tabs>
			</main>
		</div>
	);
}
