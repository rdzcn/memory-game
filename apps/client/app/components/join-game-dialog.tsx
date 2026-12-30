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
				<Button>Join Game</Button>
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Join Game</DialogTitle>
				</DialogHeader>
				<form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
					<div className="space-y-2">
						<Label htmlFor="username">Your Username</Label>
						<Input
							id="username"
							{...register("username", { required: "Username is required" })}
						/>
						{errors.username && (
							<p className="text-red-500 text-sm">{errors.username.message}</p>
						)}
					</div>
					{error && <p className="text-red-500 text-sm">{error}</p>}
					<Button type="submit">Join Game</Button>
				</form>
			</DialogContent>
		</Dialog>
	);
}
