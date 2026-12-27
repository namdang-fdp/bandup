import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';

/** How much of a limit is used. Red once little is left, and the words say it too. */
export function Meter({
    name,
    words,
    share,
    warnAt = 0.8,
}: {
    name: string;
    words: string;
    /** Of the limit; may be above one. */
    share: number;
    warnAt?: number;
}) {
    return (
        <div className="grid gap-1.5">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold">{name}</span>
                <strong className="tabular-nums">{words}</strong>
            </p>
            <Progress
                value={Math.min(100, share * 100)}
                aria-label={name}
                aria-valuetext={words}
                className={cn(
                    'h-2.5',
                    share >= warnAt &&
                        'bg-destructive-soft [&_[data-slot=progress-indicator]]:bg-destructive',
                )}
            />
        </div>
    );
}
