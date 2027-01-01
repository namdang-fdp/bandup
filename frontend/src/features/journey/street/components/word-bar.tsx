import { CornerDownLeft, Delete } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { useFrames } from '../hooks/use-frames';
import type { Limit, Question } from '../logic/sentence';

type WordBarProps = {
    question: Question;
    /** Something covers the game: the bar is away, and keeps what you have picked. */
    covered: boolean;
    /** A piece was picked. */
    onPick: () => void;
    onAsk: (pieces: readonly string[]) => void;
    /** The time you have, as a line around it. */
    limit?: () => Limit | undefined;
};

/**
 * Puts a sentence together, with the number keys or the mouse. Low, at the bottom: the street stays
 * in sight, and you can still walk. Give it the id of the question as its `key`.
 */
export function WordBar({
    question,
    covered,
    onPick,
    onAsk,
    limit,
}: WordBarProps) {
    const [picked, setPicked] = useState<number[]>([]);
    const t = useTranslations('journey.street');
    const { start, rest, pieces, why, item, end } = question;
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    function pick(index: number) {
        if (index >= pieces.length) return;
        onPick();
        setPicked((now) =>
            now.includes(index)
                ? now.filter((each) => each !== index)
                : // Only one piece fits into the gap.
                  (start ?? rest)
                  ? [index]
                  : [...now, index],
        );
    }
    const undo = () => setPicked((now) => now.slice(0, -1));
    function ask() {
        if (!picked.length) return;
        onAsk(picked.map((index) => pieces[index]));
        setPicked([]);
    }
    const press = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.repeat || covered) return;
        const { code } = event;
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
        if (digit) pick(Number(digit[1]) - 1);
        else if (code === 'Backspace') undo();
        else if (code === 'Enter' || code === 'NumpadEnter') {
            event.preventDefault();
            ask();
        }
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
    if (covered) return null;
    // The keys of the game must keep working after a click.
    const keepFocus = (event: React.MouseEvent) => event.preventDefault();
    return (
        <section
            aria-label={t(end ? 'yourSentence' : 'yourQuestion')}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(52rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 pt-3 pb-3.5 text-[#351d2d]`}
        >
            {limit && <TimeLeft limit={limit} />}
            <p className="mb-2 flex flex-wrap items-baseline gap-x-3 text-[15px] leading-snug">
                <span className="rounded-md bg-[#fbd452] px-1.5 py-0.5">
                    {item[locale]}
                </span>
                <span className="font-semibold">{why[locale]}</span>
            </p>
            <p
                aria-live="polite"
                className="mb-2.5 flex min-h-9 flex-wrap items-center gap-1.5 border-b-2 border-dashed border-[#351d2d]/40 pb-1.5 text-xl leading-tight"
            >
                {start && <span>{start}</span>}
                {picked.map((index) => (
                    <span
                        key={index}
                        className="journey-pop rounded-md bg-[#f2a3c0] px-2 py-0.5"
                    >
                        {pieces[index]}
                    </span>
                ))}
                {!picked.length && (
                    <span className="text-base font-medium opacity-60">
                        {t('picks')}
                    </span>
                )}
                {rest && <span>{rest}</span>}
            </p>
            <div className="flex flex-wrap items-center gap-2">
                {pieces.map((piece, index) => (
                    <button
                        key={piece}
                        type="button"
                        aria-label={t('piece', { n: index + 1, text: piece })}
                        aria-pressed={picked.includes(index)}
                        onMouseDown={keepFocus}
                        onClick={() => pick(index)}
                        className={`${button} flex items-center gap-2 bg-white px-2.5 pt-1.5 pb-1.5 text-lg aria-pressed:opacity-40`}
                    >
                        <span className="text-[13px] opacity-60">
                            {index + 1}
                        </span>
                        {piece}
                    </button>
                ))}
                <button
                    type="button"
                    aria-label={t('clear')}
                    onMouseDown={keepFocus}
                    onClick={undo}
                    disabled={!picked.length}
                    className={`${button} ml-auto bg-[#e6d3df] px-2.5 pt-1.5 pb-1.5 disabled:opacity-40`}
                >
                    <Delete className="size-5" />
                </button>
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={ask}
                    disabled={!picked.length}
                    className={`${button} flex items-center gap-2 bg-[#ba4374] pt-1.5 pb-1.5 text-lg text-white disabled:opacity-40`}
                >
                    {t(end ? 'say' : 'ask')}
                    <CornerDownLeft className="size-4" />
                </button>
            </div>
        </section>
    );
}

/** The time for a question, as a line around the bar that gets shorter. */
function TimeLeft({ limit }: { limit: () => Limit | undefined }) {
    const line = useRef<SVGRectElement>(null);
    useFrames(() => {
        const now = limit();
        const own = line.current;
        if (!own) return;
        own.style.visibility = now ? 'visible' : 'hidden';
        if (!now) return;
        const part = now.left / now.total;
        own.style.strokeDashoffset = String(1 - part);
        own.style.stroke = part < 0.3 ? '#e0312f' : '#fbd452';
    });
    return (
        <svg
            aria-hidden
            className="pointer-events-none absolute -inset-2 size-[calc(100%+1rem)] overflow-visible"
        >
            <rect
                ref={line}
                width="100%"
                height="100%"
                rx={14}
                fill="none"
                strokeWidth={7}
                pathLength={1}
                strokeDasharray={1}
                className="invisible"
            />
        </svg>
    );
}
