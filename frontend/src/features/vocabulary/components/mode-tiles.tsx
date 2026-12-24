import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Direction } from '../api/decks';
import { directionQuery } from '../hooks/use-direction';

const bar = 'bg-card h-2.5 w-16 rounded-full';
const modes: { mode: 'flip' | 'choice' | 'type' | 'test'; art: ReactNode }[] = [
    {
        mode: 'flip',
        art: (
            <>
                <span className="bg-card h-10 w-13 translate-x-3 -rotate-12 rounded-lg opacity-80 shadow-xs" />
                <span className="bg-card font-heading grid h-10 w-13 -translate-x-3 rotate-3 place-items-center rounded-lg text-sm font-extrabold shadow-sm transition-transform duration-250 group-hover:-rotate-3 motion-reduce:transition-none">
                    Aa
                </span>
            </>
        ),
    },
    {
        mode: 'choice',
        art: (
            <span className="grid gap-1.5">
                <span className={bar} />
                <span className={cn(bar, 'bg-primary')} />
                <span className={bar} />
            </span>
        ),
    },
    {
        mode: 'type',
        art: (
            <span className="bg-card border-primary flex h-9 items-center rounded-lg border-2 px-3 text-sm font-bold">
                cut d
                <span className="bg-primary ml-px h-4 w-0.5 animate-pulse motion-reduce:animate-none" />
            </span>
        ),
    },
    {
        mode: 'test',
        art: (
            <span className="bg-card relative grid h-12 w-14 content-center gap-1.5 rounded-lg px-2.5 shadow-xs">
                <span className="bg-input h-1 rounded-full" />
                <span className="bg-input h-1 rounded-full" />
                <span className="bg-input h-1 w-2/3 rounded-full" />
                <span className="bg-success absolute -right-2 -bottom-1.5 grid size-5 place-items-center rounded-full text-white">
                    <Check className="size-3" />
                </span>
            </span>
        ),
    },
];
const tile =
    'bg-card grid content-start gap-3 rounded-3xl border p-3 shadow-sm';

/** Four ways to study a deck, each with a small picture of what it asks for. */
export function ModeTiles({
    deckId,
    direction,
    locked,
}: {
    deckId: string;
    direction: Direction;
    /** Too few cards to offer four different answers. */
    locked: boolean;
}) {
    const t = useTranslations('vocabulary.modes');
    return (
        <ul className="grid grid-cols-2 gap-3">
            {modes.map(({ mode, art }) => {
                const closed = locked && (mode === 'choice' || mode === 'test');
                const body = (
                    <>
                        <span
                            aria-hidden
                            className="bg-brand-soft flex h-16 items-center justify-center overflow-hidden rounded-2xl"
                        >
                            {art}
                        </span>
                        <span className="px-1 pb-1">
                            <span className="block font-extrabold">
                                {t(`${mode}.name`)}
                            </span>
                            <span className="text-muted-foreground block text-sm text-pretty">
                                {t(closed ? 'locked' : `${mode}.text`)}
                            </span>
                        </span>
                    </>
                );
                return (
                    <li key={mode} className="grid">
                        {closed ? (
                            <div className={cn(tile, 'bg-muted shadow-none')}>
                                {body}
                            </div>
                        ) : (
                            <Link
                                // Typing is always from the meaning.
                                href={`/decks/${deckId}/${mode}${mode === 'type' ? '' : directionQuery(direction)}`}
                                className={cn(
                                    tile,
                                    'group hover:border-ring focus-visible:ring-ring/50 transition-colors outline-none focus-visible:ring-[3px]',
                                )}
                            >
                                {body}
                            </Link>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
