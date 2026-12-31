"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { CirclePlus } from "lucide-react";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@client/components/ui/dialog";
import { Input } from "@client/components/ui/input";
import { Label } from "@client/components/ui/label";
import { Button } from "@client/components/ui/button";
import socket from "@client/requests/socketHandler";
import { savePlayerToken } from "@client/app/utils/player-token";
import type { PlayerCredentials, PlayMode } from "@memory-game/common";
import { FormError } from "./form-error";
import { OptionGroup } from "./option-group";

type FormData = {
	gameTitle: string;
	username: string;
	cardCount: number;
	playMode: PlayMode;
};

const PLAY_MODES = [
	{ value: "single-player", label: "Single Player" },
	{ value: "multi-player", label: "Two Players" },
] as const;

const DIFFICULTIES = [
	{ value: "12", label: "Easy (12)" },
	{ value: "16", label: "Medium (16)" },
	{ value: "24", label: "Hard (24)" },
] as const;

export default function CreateGameDialog() {
	const [open, setOpen] = useState(false);
	const [error, setError] = useState("");
	const {
		register,
		handleSubmit,
		setValue,
		formState: { errors },
	} = useForm<FormData>({ defaultValues: { cardCount: 12, playMode: "single-player" } });
	const router = useRouter();

	useEffect(() => {
		const handleGameCreated = ({ gameId, playerId, token }: PlayerCredentials) => {
			savePlayerToken(playerId, token);
			router.push(`/game/${gameId}?playerId=${playerId}`);
		};
		const handleError = ({ message }: { message: string }) => setError(message);

		socket.on("game-created", handleGameCreated);
		socket.on("error", handleError);

		return () => {
			socket.off("game-created", handleGameCreated);
			socket.off("error", handleError);
		};
	}, [router]);

	const onSubmit = (data: FormData) => {
		setError("");
		socket.emit("create-game", data);
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button>
					<CirclePlus aria-hidden />
					Create a Game
				</Button>
			</DialogTrigger>
			<DialogContent aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>Create a Game</DialogTitle>
				</DialogHeader>
				<form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
					<div className="space-y-2">
						<Label htmlFor="gameTitle">Game name</Label>
						<Input
							id="gameTitle"
							maxLength={50}
							{...register("gameTitle", { required: "Game name is required" })}
						/>
						<FormError message={errors.gameTitle?.message} />
					</div>
					<div className="space-y-2">
						<Label htmlFor="username">Your player name</Label>
						<Input
							id="username"
							maxLength={50}
							{...register("username", { required: "Player name is required" })}
						/>
						<FormError message={errors.username?.message} />
					</div>
					<OptionGroup
						label="Players"
						options={PLAY_MODES}
						defaultValue="single-player"
						onChange={(value) => setValue("playMode", value)}
						className="sm:grid-cols-2"
					/>
					<OptionGroup
						label="Difficulty"
						options={DIFFICULTIES}
						defaultValue="12"
						onChange={(value) => setValue("cardCount", Number(value))}
						className="sm:grid-cols-3"
					/>
					<FormError message={error} />
					<Button type="submit" className="w-full">
						Create Game
					</Button>
				</form>
			</DialogContent>
		</Dialog>
	);
}
