"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { cn } from "@client/lib/utils";
import type { Card } from "@memory-game/common";

interface MemoryCardProps {
	card: Card;
	position: number;
	disabled: boolean;
	onFlip: (id: number) => void;
}

const faceClasses =
	"absolute inset-0 flex items-center justify-center overflow-hidden rounded-lg border-2 shadow-hard-sm backface-hidden sm:rounded-2xl";

export function MemoryCard({
	card,
	position,
	disabled,
	onFlip,
}: MemoryCardProps) {
	const { id, value, isFlipped, isMatched } = card;
	const isOpen = isFlipped || isMatched;

	return (
		<button
			type="button"
			// Not the disabled attribute, it would drop the keyboard focus on every flip
			aria-disabled={disabled || isOpen}
			aria-label={`Card ${position}, ${isOpen ? value : "face down"}${isMatched ? ", matched" : ""}`}
			onClick={() => !disabled && !isOpen && onFlip(id)}
			className={cn(
				"perspective-1000 block h-full w-full rounded-lg sm:rounded-2xl transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				disabled || isOpen ? "cursor-default" : "hover:-translate-y-0.5",
			)}
		>
			<motion.div
				className="relative h-full w-full transform-style-3d"
				initial={false}
				animate={{ rotateY: isOpen ? 180 : 0 }}
				transition={{ duration: 0.2, ease: "easeOut" }}
			>
				<div className={cn(faceClasses, "bg-success")}>
					<Image
						src="/images/pokeball.svg"
						alt=""
						width={96}
						height={96}
						className="h-1/2 w-1/2 object-contain"
					/>
				</div>
				<div
					className={cn(
						faceClasses,
						"rotate-y-180",
						isMatched ? "bg-primary" : "bg-background",
					)}
				>
					{value && (
						<Image
							src={`/images/${value}.svg`}
							alt=""
							fill
							className="object-contain p-1 sm:p-2"
						/>
					)}
				</div>
			</motion.div>
		</button>
	);
}
