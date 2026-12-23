import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

/** A few choices side by side, of which one is always on. */
export function Segments<Value extends string>({
    label,
    value,
    items,
    onChange,
    className,
}: {
    label: string;
    value: Value;
    items: { value: Value; text: string }[];
    onChange: (value: Value) => void;
    className?: string;
}) {
    return (
        <ToggleGroup
            type="single"
            value={value}
            // Pressing the one that is on would turn it off.
            onValueChange={(next) => next && onChange(next as Value)}
            aria-label={label}
            className={cn(
                'bg-muted max-w-full [scrollbar-width:none] gap-1 overflow-x-auto rounded-full p-1',
                className,
            )}
        >
            {items.map(({ value, text }) => (
                <ToggleGroupItem
                    key={value}
                    value={value}
                    className="text-muted-foreground data-[state=on]:bg-card data-[state=on]:text-brand-text h-9 flex-auto rounded-full px-3 font-bold tabular-nums first:rounded-l-full last:rounded-r-full data-[state=on]:shadow-xs max-sm:px-2"
                >
                    {text}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
