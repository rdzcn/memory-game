import { useEffect, useState } from "react";

const CountUp = ({
	startedAt,
	finishedAt,
}: { startedAt: number; finishedAt?: number }) => {
	const [elapsedTime, setElapsedTime] = useState(0);

	useEffect(() => {
		if (!startedAt) return;

		const startTime = new Date(startedAt).getTime();
		const updateTimer = () => {
			const end = finishedAt ?? Date.now();
			// Server and client clocks can differ slightly
			setElapsedTime(Math.max(0, Math.floor((end - startTime) / 1000)));
		};

		updateTimer();
		if (finishedAt) return;

		const interval = setInterval(updateTimer, 1000);

		return () => clearInterval(interval);
	}, [startedAt, finishedAt]);

	return <div>Elapsed Time: {elapsedTime}s</div>;
};

export default CountUp;