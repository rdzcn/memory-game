import { useId } from "react";
import { Label } from "@client/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@client/components/ui/radio-group";
import { cn } from "@client/lib/utils";

interface OptionGroupProps<T extends string> {
	label: string;
	options: readonly { value: T; label: string }[];
	defaultValue: T;
	onChange: (value: T) => void;
	className?: string;
}

export function OptionGroup<T extends string>({
	label,
	options,
	defaultValue,
	onChange,
	className,
}: OptionGroupProps<T>) {
	const id = useId();

	return (
		<div className="space-y-2">
			<p id={id} className="text-sm font-bold leading-none">
				{label}
			</p>
			<RadioGroup
				aria-labelledby={id}
				defaultValue={defaultValue}
				onValueChange={(value) => onChange(value as T)}
				className={cn("gap-3", className)}
			>
				{options.map((option) => (
					<Label
						key={option.value}
						className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border-2 bg-background px-3 transition-colors hover:bg-accent has-[[data-state=checked]]:bg-accent has-[[data-state=checked]]:text-accent-foreground"
					>
						<RadioGroupItem value={option.value} />
						{option.label}
					</Label>
				))}
			</RadioGroup>
		</div>
	);
}
