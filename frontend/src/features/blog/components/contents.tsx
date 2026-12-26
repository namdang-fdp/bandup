'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { cn } from '@/lib/utils';
import { useReading, type Reading } from '../hooks/use-reading';
import type { Heading } from '../utils/outline';
import { railOf, type Rail } from '../utils/rail';

const inset = (level: number) => (level > 2 ? 18 : 5);

/**
 * The headings of an article with a line beside them. Its bright part covers what is on the screen
 * and glides along while the reader scrolls. Without JavaScript it is a plain list of links.
 */
export function Contents({ headings }: { headings: Heading[] }) {
    const t = useTranslations('blog');
    const reading = useReading(headings);
    return (
        <nav aria-labelledby="contents">
            <h2
                id="contents"
                className="text-muted-foreground mb-3 font-sans text-sm font-bold"
            >
                {t('contents')}
            </h2>
            <Headings headings={headings} reading={reading} />
        </nav>
    );
}

/** The same for a narrow page: a bar that stays on top and says where the reader is. */
export function ContentsBar({ headings }: { headings: Heading[] }) {
    const t = useTranslations('blog');
    const reading = useReading(headings);
    const box = useRef<HTMLDetailsElement>(null);
    useEffect(() => {
        const close = (event: PointerEvent) => {
            const bar = box.current!;
            if (bar.open && !bar.contains(event.target as Node))
                bar.open = false;
        };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, []);
    const now = reading && headings[reading.from];
    const done = reading ? (reading.to + 1) / headings.length : 0;
    return (
        <details
            ref={box}
            // The text fades out above it instead of showing in the gap.
            className="group before:from-background sticky top-2 z-20 before:pointer-events-none before:absolute before:inset-x-0 before:-top-2 before:-z-10 before:h-12 before:bg-linear-to-b before:to-transparent @5xl:hidden"
            onKeyDown={(event) => {
                if (event.key === 'Escape') event.currentTarget.open = false;
            }}
        >
            <summary className="bg-card/95 focus-visible:ring-ring/50 flex h-12 cursor-pointer list-none items-center gap-3 rounded-full border px-4 font-bold shadow-sm backdrop-blur outline-none focus-visible:ring-[3px] [&::-webkit-details-marker]:hidden">
                <svg
                    aria-hidden
                    viewBox="0 0 20 20"
                    className="size-5 shrink-0 -rotate-90"
                    fill="none"
                    strokeWidth="2.5"
                >
                    <circle cx="10" cy="10" r="8" className="stroke-border" />
                    <circle
                        cx="10"
                        cy="10"
                        r="8"
                        pathLength="1"
                        strokeDasharray="1"
                        strokeLinecap="round"
                        className="stroke-primary ease-smooth-out transition-[stroke-dashoffset,opacity] duration-500 motion-reduce:transition-none"
                        style={{
                            strokeDashoffset: 1 - done,
                            opacity: done && 1,
                        }}
                    />
                </svg>
                <span
                    key={now?.id}
                    className="animate-in fade-in slide-in-from-bottom-1 min-w-0 flex-1 truncate duration-200 motion-reduce:animate-none"
                >
                    {now?.text ?? t('contents')}
                </span>
                <ChevronDown
                    aria-hidden
                    className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
            </summary>
            <nav
                aria-label={t('contents')}
                className="bg-popover absolute inset-x-0 top-full mt-2 max-h-[60dvh] overflow-y-auto rounded-3xl border p-5 shadow-lg"
            >
                <Headings
                    headings={headings}
                    reading={reading}
                    onPick={() => {
                        box.current!.open = false;
                    }}
                />
            </nav>
        </details>
    );
}

function Headings({
    headings,
    reading,
    onPick,
}: {
    headings: Heading[];
    reading: Reading;
    onPick?: () => void;
}) {
    const list = useRef<HTMLOListElement>(null);
    const [rail, draw] = useState<Rail>();
    useEffect(() => {
        const box = list.current!;
        const measure = () => {
            const links = [...box.querySelectorAll('a')];
            // Folded away it has no size.
            if (box.clientHeight)
                draw(
                    railOf(
                        links.map((link, i) => ({
                            x: inset(headings[i].level),
                            top: link.offsetTop + 6,
                            bottom: link.offsetTop + link.offsetHeight - 6,
                        })),
                    ),
                );
        };
        const observer = new ResizeObserver(measure);
        observer.observe(box);
        return () => observer.disconnect();
    }, [headings]);

    // A long list follows the reader.
    const to = reading?.to;
    useEffect(() => {
        const link = list.current!.querySelectorAll('a')[to ?? 0];
        const scroller = list.current!.closest<HTMLElement>('[data-scroller]');
        if (!link || !scroller) return;
        const { offsetTop: top, offsetHeight: height } = link;
        const { scrollTop, clientHeight } = scroller;
        if (
            top < scrollTop + 32 ||
            top + height > scrollTop + clientHeight - 32
        )
            scroller.scrollTo({ top: top - clientHeight / 2 });
    }, [to]);

    return (
        <ol ref={list} className="relative text-[0.9375rem] leading-snug">
            {rail && <Line rail={rail} reading={reading} />}
            {headings.map(({ id, text, level }, i) => {
                const seen = !!reading && i >= reading.from && i <= reading.to;
                return (
                    <li key={id}>
                        <a
                            href={`#${id}`}
                            aria-current={
                                reading?.from === i ? 'location' : undefined
                            }
                            className={cn(
                                'hover:text-foreground focus-visible:ring-ring/50 block rounded-md py-1.5 break-words transition-colors outline-none focus-visible:ring-[3px]',
                                level > 2 ? 'pl-9' : 'pl-6',
                                seen
                                    ? 'text-brand-text'
                                    : 'text-muted-foreground',
                            )}
                            onClick={(event) => {
                                onPick?.();
                                glide(event, id);
                            }}
                        >
                            {text}
                        </a>
                    </li>
                );
            })}
        </ol>
    );
}

function Line({ rail, reading }: { rail: Rail; reading: Reading }) {
    // Where it was before the reader left the article, so it shrinks in place.
    const [last, keep] = useState(reading);
    if (reading && reading !== last) keep(reading);
    const { path, width, height, entries } = rail;
    const from = entries[last?.from ?? 0];
    const to = entries[last?.to ?? 0];
    if (!from || !to) return null;
    const top = reading ? from.top : to.bottom;
    const move =
        'ease-smooth-out transition-[clip-path,offset-distance,opacity] duration-500 motion-reduce:transition-none';
    const line = (className: string) => (
        <path d={path} fill="none" strokeWidth="2" className={className} />
    );
    return (
        <div aria-hidden className="pointer-events-none absolute inset-0">
            <svg width={width} height={height} className="absolute">
                {line('stroke-border')}
            </svg>
            <svg
                width={width}
                height={height}
                className={cn('absolute', move)}
                style={{
                    clipPath: `polygon(0 ${top}px, 100% ${top}px, 100% ${to.bottom}px, 0 ${to.bottom}px)`,
                }}
            >
                {line('stroke-primary')}
            </svg>
            <span
                className={cn(
                    'bg-primary absolute top-0 left-0 size-2.5 rounded-full',
                    move,
                )}
                style={{
                    offsetPath: `path("${path}")`,
                    offsetDistance: `${to.end}px`,
                    opacity: reading ? 1 : 0,
                }}
            />
        </div>
    );
}

/** Scrolls there instead of jumping. A click with a key held opens a tab, as anywhere. */
function glide(event: MouseEvent, id: string) {
    const heading = document.getElementById(id);
    if (!heading || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    heading.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
    history.pushState(null, '', `#${id}`);
    // The next Tab goes on from there, like after a real jump.
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
}
