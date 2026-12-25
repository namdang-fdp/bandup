import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';

/** One number that opens what it counts. Without a number it invites to the first one. */
export function StatTile({
    href,
    icon: Icon,
    value,
    text,
}: {
    href: string;
    icon: LucideIcon;
    value?: number;
    text: string;
}) {
    return (
        <Link
            href={href}
            className="bg-muted hover:bg-accent focus-visible:ring-ring/50 flex min-h-20 items-center gap-4 rounded-2xl px-4 py-3 transition-colors outline-none focus-visible:ring-[3px]"
        >
            <span className="bg-card text-brand-text grid size-10 shrink-0 place-items-center rounded-full">
                <Icon aria-hidden className="size-5" />
            </span>
            {/* A space between the two, or a screen reader joins them. */}
            <span className="min-w-0">
                {value !== undefined && (
                    <span className="font-heading block text-2xl leading-tight font-extrabold tabular-nums">
                        {value}{' '}
                    </span>
                )}
                <span
                    className={
                        value === undefined
                            ? 'font-bold'
                            : 'text-muted-foreground text-sm font-semibold'
                    }
                >
                    {text}
                </span>
            </span>
        </Link>
    );
}
