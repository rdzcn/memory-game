"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@client/app/utils";

interface CountUpProps {
	startedAt?: number;
	finishedAt?: number;
}

export default function CountUp({ startedAt, finishedAt }: CountUpProps) {
	const [now, setNow] = useState(() => Date.now());
	const isRunning = Boolean(startedAt && !finishedAt);

	useEffect(() => {
		if (!isRunning) return;

		setNow(Date.now());
		const interval = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(interval);
	}, [isRunning]);

	return <>{startedAt ? formatDuration(startedAt, finishedAt ?? now) : "00:00"}</>;
}
