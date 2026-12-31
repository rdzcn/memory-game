export function FormError({ message }: { message?: string }) {
	if (!message) return null;

	return (
		<p role="alert" className="text-sm font-bold text-destructive-foreground">
			{message}
		</p>
	);
}
