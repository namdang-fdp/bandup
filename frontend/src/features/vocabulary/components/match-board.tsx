import { useTranslations } from 'next-intl';
import { useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import type { VocabCard } from '../api/decks';
import { useAnswerTime } from '../hooks/use-answer-time';
import { tilesFor } from '../utils/match';

const perRow = 4;
const steps: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -perRow,
    ArrowDown: perRow,
};

/** Sixteen tiles, all face up: eight words and eight meanings. */
export function MatchBoard({
    pairs,
    onDone,
}: {
    pairs: VocabCard[];
    /** `ms` is missing when the page was out of sight during the game. */
    onDone: (result: { ms?: number; missed: VocabCard[] }) => void;
}) {
    const t = useTranslations('vocabulary.match');
    const [tiles] = useState(() => tilesFor(pairs));
    const [picked, setPicked] = useState<number | null>(null);
    const [paired, setPaired] = useState<string[]>([]);
    const [missed, setMissed] = useState<VocabCard[]>([]);
    /** Counts, so that the same two shake again. */
    const [wrong, setWrong] = useState({ places: [] as number[], turn: 0 });
    const time = useAnswerTime();

    function pick(place: number) {
        const { card, side } = tiles[place];
        if (paired.includes(card.id)) return;
        const first = picked === null ? null : tiles[picked];
        if (picked === null || !first || first.side === side) {
            setPicked(place === picked ? null : place);
            setWrong({ ...wrong, places: [] });
            return;
        }
        setPicked(null);
        if (first.card.id === card.id) {
            const now = [...paired, card.id];
            setPaired(now);
            setWrong({ ...wrong, places: [] });
            if (now.length === pairs.length) onDone({ ms: time(), missed });
            return;
        }
        const asked = side === 'term' ? card : first.card;
        if (!missed.includes(asked)) setMissed([...missed, asked]);
        setWrong({ places: [picked, place], turn: wrong.turn + 1 });
    }
    function move(event: KeyboardEvent<HTMLElement>) {
        const step = steps[event.key];
        if (!step) return;
        const all = [...event.currentTarget.querySelectorAll('button')];
        const from = all.indexOf(document.activeElement as HTMLButtonElement);
        event.preventDefault();
        all[from + step]?.focus();
    }
    return (
        <>
            <ul
                aria-label={t('board')}
                onKeyDown={move}
                className="grid flex-1 auto-rows-fr grid-cols-4 gap-1.5 sm:gap-4"
            >
                {tiles.map(({ card, side }, place) => {
                    const done = paired.includes(card.id);
                    const shaking = wrong.places.includes(place);
                    return (
                        <li key={`${card.id}.${side}`} className="grid">
                            <button
                                type="button"
                                autoFocus={place === 0}
                                aria-pressed={place === picked}
                                // Not `disabled`, which would throw the focus away.
                                aria-disabled={done}
                                onClick={() => pick(place)}
                                className={cn(
                                    'border-input focus-visible:ring-ring/50 grid min-h-24 place-items-center rounded-2xl border-2 px-1.5 py-2 text-center text-[0.8125rem] leading-snug transition-[background-color,border-color,opacity] duration-200 outline-none focus-visible:ring-[3px] motion-reduce:transition-none sm:min-h-28 sm:rounded-3xl sm:px-4 sm:text-lg lg:text-2xl lg:leading-snug',
                                    side === 'term'
                                        ? 'bg-card font-extrabold'
                                        : 'bg-muted font-semibold',
                                    !done && 'hover:border-ring',
                                    place === picked &&
                                        'border-primary bg-brand-soft',
                                    shaking &&
                                        'border-destructive bg-destructive-soft',
                                    done &&
                                        'border-success bg-success-soft opacity-35',
                                )}
                            >
                                <span
                                    key={shaking ? wrong.turn : 'still'}
                                    lang={side === 'term' ? 'en' : 'vi'}
                                    className={cn(
                                        'line-clamp-4 max-w-full break-words hyphens-auto',
                                        shaking && 'shake',
                                    )}
                                >
                                    {card[side]}
                                </span>
                                {done && (
                                    <span className="sr-only">
                                        {t('paired')}
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
            <p
                role="status"
                className="min-h-7 text-center text-lg font-bold md:text-xl"
            >
                {wrong.places.length > 0
                    ? t('wrong')
                    : paired.length > 0 &&
                      t('right', { left: pairs.length - paired.length })}
            </p>
        </>
    );
}
