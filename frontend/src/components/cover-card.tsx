import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const hit = 'text-left outline-none after:absolute after:inset-0';

/** A picture with a few words under it. The whole card opens it. */
export function CoverCard({
    art,
    pill,
    badge,
    title,
    lines = [],
    href,
    onClick,
}: {
    /** Fills the picture. */
    art: ReactNode;
    /** What kind of thing it is, on the picture. */
    pill?: string;
    /** What became of it: green when it is finished. */
    badge?: { text: string; done: boolean };
    title: ReactNode;
    lines?: (string | false | null | undefined)[];
    href?: string;
    onClick?: () => void;
}) {
    return (
        <article className="group bg-card focus-within:ring-ring/50 relative flex h-full flex-col overflow-hidden rounded-3xl shadow-sm transition-shadow focus-within:ring-[3px] hover:shadow-lg">
            <div className="relative aspect-video overflow-hidden">
                {art}
                {pill && (
                    <span className="bg-card absolute bottom-3 left-3 rounded-full px-3 py-0.5 text-sm font-extrabold">
                        {pill}
                    </span>
                )}
                {badge && (
                    <span
                        className={cn(
                            'absolute right-3 bottom-3 rounded-full px-3 py-0.5 text-sm font-extrabold tabular-nums',
                            badge.done
                                ? 'bg-success-soft text-success'
                                : 'bg-accent text-accent-foreground',
                        )}
                    >
                        {badge.text}
                    </span>
                )}
            </div>
            <div className="grid content-start gap-1 px-5 pt-4 pb-5">
                <h3 className="group-hover:text-brand-text font-sans text-lg leading-snug font-extrabold break-words">
                    {href ? (
                        <Link href={href} className={hit}>
                            {title}
                        </Link>
                    ) : (
                        <button
                            type="button"
                            onClick={onClick}
                            className={cn(hit, 'cursor-pointer')}
                        >
                            {title}
                        </button>
                    )}
                </h3>
                {lines.filter(Boolean).map((line, i) => (
                    <p
                        key={i}
                        className="text-muted-foreground text-sm font-semibold"
                    >
                        {line}
                    </p>
                ))}
            </div>
        </article>
    );
}
