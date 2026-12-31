import { Check, Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Deck, Direction } from '../api/decks';
import { usePlayable } from '../hooks/use-decks';
import { directionQuery } from '../hooks/use-direction';
import { useVoice } from '../hooks/use-voice';
import { audible, type Need } from '../utils/playable';

const bar = 'bg-card h-2.5 w-16 rounded-full';
const modes: {
    mode: 'flip' | 'choice' | 'type' | 'listen' | 'cloze' | 'match' | 'test';
    need?: Need;
    /** Always asked in the same direction. */
    oneWay?: boolean;
    art: ReactNode;
}[] = [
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
        need: 'options',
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
        oneWay: true,
        art: (
            <span className="bg-card border-primary flex h-9 items-center rounded-lg border-2 px-3 text-sm font-bold">
                cut d
                <span className="bg-primary ml-px h-4 w-0.5 animate-pulse motion-reduce:animate-none" />
            </span>
        ),
    },
    {
        mode: 'listen',
        need: 'letters',
        oneWay: true,
        art: (
            <span className="flex items-center gap-2.5">
                <span className="bg-primary text-primary-foreground grid size-10 place-items-center rounded-full transition-transform duration-250 group-hover:scale-110 motion-reduce:transition-none">
                    <Volume2 className="size-5" />
                </span>
                <span className="bg-card h-2.5 w-12 rounded-full" />
            </span>
        ),
    },
    {
        mode: 'cloze',
        need: 'example',
        oneWay: true,
        art: (
            <span className="bg-card grid gap-2 rounded-lg px-3 py-2.5 shadow-xs">
                <span className="bg-input h-1 w-16 rounded-full" />
                <span className="flex items-end gap-1.5">
                    <span className="bg-input h-1 w-4 rounded-full" />
                    <span className="border-primary group-hover:bg-primary/20 h-3 w-9 border-b-2 transition-colors duration-250 motion-reduce:transition-none" />
                </span>
            </span>
        ),
    },
    {
        mode: 'match',
        need: 'pairs',
        oneWay: true,
        art: (
            <span className="grid grid-cols-4 gap-1">
                {Array.from({ length: 12 }, (_, index) => (
                    <span
                        key={index}
                        className={cn(
                            'bg-card h-3 w-5 rounded-sm transition-colors duration-250 motion-reduce:transition-none',
                            (index === 1 || index === 10) && 'bg-primary',
                            (index === 4 || index === 7) &&
                                'group-hover:bg-success',
                        )}
                    />
                ))}
            </span>
        ),
    },
    {
        mode: 'test',
        need: 'options',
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

/** The ways to study a deck, each with a small picture of what it asks for. */
export function ModeTiles({
    deck: { id, items: cards, matchBestMs },
    direction,
}: {
    /** As it was read. */
    deck: Deck;
    direction: Direction;
}) {
    const t = useTranslations('vocabulary.modes');
    const voice = useVoice();
    const letters = usePlayable(cards, direction, 'letters');
    const counts = {
        options: usePlayable(cards, direction, 'options').size,
        example: usePlayable(cards, direction, 'example').size,
        pairs: usePlayable(cards, direction, 'pairs').size,
        letters: audible(
            cards.filter(({ id }) => letters.has(id)),
            voice,
        ).length,
    };
    return (
        <ul className="grid grid-cols-2 gap-3">
            {modes.map(({ mode, need, oneWay, art }) => {
                const closed = need !== undefined && !counts[need];
                const text = closed
                    ? // There are words to write down, but nothing here reads them.
                      t(
                          `locked.${need === 'letters' && letters.size ? 'voice' : need}`,
                      )
                    : (mode === 'cloze' || mode === 'listen') &&
                        need &&
                        counts[need] < cards.length
                      ? t(`${mode}.some`, {
                            count: counts[need],
                            total: cards.length,
                        })
                      : mode === 'match' && matchBestMs !== null
                        ? t('match.best', { seconds: matchBestMs / 1000 })
                        : t(`${mode}.text`);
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
                                {text}
                            </span>
                        </span>
                    </>
                );
                return (
                    <li key={mode} className="grid last:odd:col-span-2">
                        {closed ? (
                            <div className={cn(tile, 'bg-muted shadow-none')}>
                                {body}
                            </div>
                        ) : (
                            <Link
                                href={`/decks/${id}/${mode}${oneWay ? '' : directionQuery(direction)}`}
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
