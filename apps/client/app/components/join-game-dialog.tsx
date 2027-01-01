"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import {
	Dialog,
	DialogTrigger,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@client/components/ui/dialog";
import { Input } from "@client/components/ui/input";
import { Label } from "@client/components/ui/label";
import { Button } from "@client/components/ui/button";
import socket from "@client/requests/socketHandler";
import { savePlayerToken } from "@client/app/utils/player-token";
import type { PlayerCredentials } from "@memory-game/common";
import { FormError } from "./form-error";

type FormData = {
	username: string;
};

export default function JoinGameDialog({ gameId }: { gameId: string }) {
	const [open, setOpen] = useState(false);
	const [error, setError] = useState("");
	const {
		register,
		handleSubmit,
		formState: { errors },
	} = useForm<FormData>();
	const router = useRouter();

	useEffect(() => {
		// Every waiting game renders this dialog, only the open one may react
		if (!open) return;

		const handlePlayerJoined = ({ playerId, token }: PlayerCredentials) => {
			savePlayerToken(playerId, token);
			router.push(`/game/${gameId}?playerId=${playerId}`);
		};
		const handleError = ({ message }: { message: string }) => setError(message);

		socket.on("player-joined", handlePlayerJoined);
		socket.on("error", handleError);

		return () => {
			socket.off("player-joined", handlePlayerJoined);
			socket.off("error", handleError);
		};
	}, [open, gameId, router]);

	const onSubmit = (data: FormData) => {
		setError("");
		socket.emit("join-game", { ...data, gameId });
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button variant="accent" className="w-full">
					Join Game
				</Button>
			</DialogTrigger>
			<DialogContent aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>Join Game</DialogTitle>
				</DialogHeader>
				<form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
					<div className="space-y-2">
						<Label htmlFor="username">Your player name</Label>
						<Input
							id="username"
							maxLength={50}
							{...register("username", { required: "Player name is required" })}
						/>
						<FormError message={errors.username?.message} />
					</div>
					<FormError message={error} />
					<Button type="submit" className="w-full">
						Join Game
					</Button>
				</form>
			</DialogContent>
		</Dialog>
	);
}
