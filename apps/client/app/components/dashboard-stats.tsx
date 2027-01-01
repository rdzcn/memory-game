import type { ReactNode } from "react";
import { type LucideIcon, Star, Trophy, Users } from "lucide-react";
import { Card, CardStrip, type StripColor } from "@client/components/ui/card";
import { Badge } from "@client/components/ui/badge";
import { cn } from "@client/lib/utils";
import type { DashboardStatistics } from "@memory-game/common";
import { formatDuration } from "../utils";
import { DifficultyBadge } from "./game-badges";
import { Stat } from "./stat";

interface StatCardProps {
	strip: StripColor;
	icon: LucideIcon;
	title: string;
	badge?: ReactNode;
	value: ReactNode;
	iconClassName?: string;
	valueClassName?: string;
	children?: ReactNode;
}

function StatCard({
	strip,
	icon: Icon,
	title,
	badge,
	value,
	iconClassName,
	valueClassName,
	children,
}: StatCardProps) {
	return (
		<Card className="flex flex-col overflow-hidden lg:min-h-[244px]">
			<CardStrip color={strip} />
			<div className="flex flex-1 flex-col justify-between gap-4 p-6">
				<div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
					<h2 className="flex items-center gap-2 text-[15px] font-bold text-muted-foreground">
						<Icon
							className={cn("h-4 w-4", iconClassName)}
							strokeWidth={2.5}
							aria-hidden
						/>
						{title}
					</h2>
					{badge}
				</div>
				<p className={cn("heading text-4xl font-black leading-9", valueClassName)}>
					{value}
				</p>
				{children}
			</div>
		</Card>
	);
}

interface DashboardStatsProps {
	onlineUsers: number;
	dashboardStatistics: DashboardStatistics | null;
}

export default function DashboardStats({
	onlineUsers,
	dashboardStatistics,
}: DashboardStatsProps) {
	const best = dashboardStatistics?.highestScoreGame;

	return (
		<section
			aria-label="Statistics"
			className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
		>
			<StatCard
				strip="success"
				icon={Users}
				title="Players Online"
				badge={<Badge variant="success">Active</Badge>}
				value={onlineUsers}
				iconClassName="text-online"
			/>
			<StatCard
				strip="primary"
				icon={Trophy}
				title="Games Completed"
				badge={<Badge>All Time</Badge>}
				value={dashboardStatistics?.gamesCount ?? "-"}
				iconClassName="text-trophy"
			/>
			<StatCard
				strip="accent"
				icon={Star}
				title="Highest Score"
				badge={best && <DifficultyBadge cardCount={best.cardCount} />}
				value={best?.gameScore ?? "-"}
				iconClassName="text-score"
				valueClassName="text-score"
			>
				{best && (
					<dl className="grid grid-cols-2 gap-x-4 gap-y-2">
						<Stat label="Player">
							{best.players.find(({ id }) => id === best.winnerId)?.name ??
								"Draw"}
						</Stat>
						<Stat label="Total Moves" numeric>
							{best.totalMoves}
						</Stat>
						<Stat label="Duration" numeric>
							{best.startedAt && best.finishedAt
								? formatDuration(best.startedAt, best.finishedAt)
								: "-"}
						</Stat>
						<Stat label="Play Mode">
							{best.players.length === 2 ? "Two players" : "Single player"}
						</Stat>
					</dl>
				)}
			</StatCard>
		</section>
	);
}
