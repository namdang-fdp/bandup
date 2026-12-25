import { cn } from '@/lib/utils';
import { barsOf } from '../utils/recording';

export const barCount = 64;

/** How loud a recording is from its beginning to its end. */
export function Waveform({
    levels,
    className,
}: {
    levels: number[];
    /** Its colour. */
    className: string;
}) {
    return (
        <div
            aria-hidden="true"
            className="flex h-10 min-w-0 flex-1 items-center gap-px sm:gap-0.5"
        >
            {barsOf(levels, barCount).map((bar, i) => (
                <span
                    key={i}
                    style={{ height: `${Math.max(8, bar * 100)}%` }}
                    className={cn('flex-1 rounded-full', className)}
                />
            ))}
        </div>
    );
}
