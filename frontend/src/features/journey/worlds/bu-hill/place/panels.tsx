/** What is written over the picture in more than one chapter of this world. */
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Line, Text } from '../../../data/types';
import type { Game, Run } from '../../../street/chapter';
import { Key } from '../../../street/components/key';
import { WordBar } from '../../../street/components/word-bar';
import type { StreetState } from '../../../street/engine/state';
import type { Asker } from './ask';
import type { Because } from './notes';

/** Draws again whenever the chapter says so, with the event `hud`. */
export function useHud({ listen }: Pick<StreetState, 'listen'>) {
    const [, tell] = useState(0);
    useEffect(
        () =>
            listen(({ type }) => {
                if (type === 'hud') tell((n) => n + 1);
            }),
        [listen],
    );
}
export const useText = () => {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    return (text: Text) => text[locale];
};

const HEADS = {
    right: {
        en: 'Right, because',
        vi: 'Đúng rồi, vì',
        ink: '#1d7a72',
        back: '#dff5e4',
    },
    near: {
        en: 'Good English, but',
        vi: 'Câu này đúng ngữ pháp, nhưng',
        ink: '#a3541b',
        back: '#fff0cf',
    },
    wrong: {
        en: 'Not yet, because',
        vi: 'Chưa đúng, vì',
        ink: '#a8324a',
        back: '#ffe3e6',
    },
    note: { en: 'Bu sees', vi: 'Bu thấy', ink: '#ba4374', back: '#fff4e6' },
} as const;

/** Why an answer was right or wrong. It stays until you have read it, and never stops you. */
export function Reason({
    note,
    high,
    higher,
}: {
    note?: Because;
    /** Above the pieces. */
    high: boolean;
    /** Above a few sentences to choose from. */
    higher?: boolean;
}) {
    const say = useText();
    if (!note) return null;
    const head = HEADS[note.kind];
    return (
        <div
            className={`pointer-events-none absolute inset-x-4 z-20 grid justify-items-center ${higher ? 'bottom-80' : high ? 'bottom-52' : 'bottom-6'}`}
        >
            <div
                key={note.n}
                role="status"
                data-written
                style={{ background: head.back }}
                className={`${plate} journey-pop max-w-2xl px-4 py-2.5 text-[17px] leading-snug text-[#351d2d]`}
            >
                <span className="mr-1.5" style={{ color: head.ink }}>
                    {say(note.head ?? head)}:
                </span>
                {note.quote && (
                    <span lang="en" className="mr-1.5">
                        “{note.quote}”
                    </span>
                )}
                <span className="font-semibold">{say(note.text)}</span>
            </div>
        </div>
    );
}

type Asking = Run & {
    asker: Asker;
    answer: (pieces: readonly string[]) => {
        right: boolean;
        help: boolean;
        misses: number;
        said: string;
        page: number;
    };
};
/** The pieces of the question that is open. */
export function AskBar({
    game,
    covered,
}: {
    game: Game<Asking>;
    covered: boolean;
}) {
    const { run, sound } = game;
    const { asker } = run;
    const { now } = asker;
    if (!now) return null;
    return (
        <WordBar
            key={now.id}
            question={now}
            covered={covered}
            onPick={() => sound.effect('tap')}
            onAsk={(pieces) => {
                const { right, help, misses, said, page } = run.answer(pieces);
                sound.effect(right ? 'right' : 'tap');
                if (help) game.help(page);
                if (!right) return;
                game.help(undefined);
                game.built(said, misses);
            }}
            limit={() => asker.limit}
        />
    );
}

export type Option = { id: string; text: Text | Line };
/** One of a few sentences to say. Number keys, or the mouse. */
export function Choices({
    title,
    why,
    question,
    options,
    covered,
    meanings,
    onPick,
}: {
    title: Text;
    why: Text;
    /** What somebody has just asked. It stays readable when the bubble is gone. */
    question?: Pick<Line, 'en'>;
    options: readonly Option[];
    covered: boolean;
    /** Shows the Vietnamese under each. Never while the English is the puzzle. */
    meanings?: boolean;
    onPick: (id: string) => void;
}) {
    const say = useText();
    const press = useEffectEvent((event: KeyboardEvent) => {
        if (
            event.ctrlKey ||
            event.altKey ||
            event.metaKey ||
            event.repeat ||
            covered
        )
            return;
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
        const option = digit && options[Number(digit[1]) - 1];
        if (option) onPick(option.id);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
    if (covered) return null;
    return (
        <section
            aria-label={say(title)}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(46rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 pt-3 pb-3.5 text-[#351d2d]`}
        >
            <p className="mb-2.5 flex flex-wrap items-baseline gap-x-3 text-base leading-snug">
                <span className="rounded-md bg-[#fbd452] px-1.5 py-0.5">
                    {say(title)}
                </span>
                <span className="font-semibold">{say(why)}</span>
            </p>
            {question && (
                <p lang="en" className="mb-2.5 text-xl leading-snug">
                    “{question.en}”
                </p>
            )}
            <div className="grid gap-2">
                {options.map(({ id, text }, i) => (
                    <button
                        key={id}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => onPick(id)}
                        className={`${button} flex items-center gap-3 bg-white py-2 text-left text-lg leading-snug`}
                    >
                        <Key>{i + 1}</Key>
                        <span>
                            <span lang="en">{text.en}</span>
                            {meanings && (
                                <span
                                    lang="vi"
                                    className="block text-base font-medium opacity-80"
                                >
                                    {text.vi}
                                </span>
                            )}
                        </span>
                    </button>
                ))}
            </div>
        </section>
    );
}

/** The card at the end: what is known now, what is not, and where it goes on. */
export function Result({
    title,
    known,
    open,
    next,
    time,
    again,
    onAgain,
    children,
}: {
    title: Text;
    known: readonly Text[];
    open: readonly Text[];
    next: Text;
    time: number;
    /** Sentences that did not come right at once. */
    again: readonly string[];
    onAgain: () => void;
    children?: ReactNode;
}) {
    const t = useTranslations('journey.street');
    const say = useText();
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    return (
        <section
            aria-label={say(title)}
            data-written
            className={`${plate} animate-enter absolute top-1/2 right-[5%] z-20 grid max-h-[90%] w-[26rem] -translate-y-1/2 gap-3.5 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d]`}
        >
            <h2 className="text-3xl">{say(title)}</h2>
            {children}
            <div>
                <h3 className="mb-1 text-lg text-[#1d7a72]">
                    {say({ en: 'What we know', vi: 'Đã biết' })}
                </h3>
                <ul className="grid list-disc gap-1 pl-5 font-medium">
                    {known.map((text) => (
                        <li key={text.en}>{say(text)}</li>
                    ))}
                </ul>
            </div>
            <div className="rounded-md bg-[#fbd452] p-3">
                <h3 className="mb-1 text-lg">
                    {say({ en: 'What we do not know', vi: 'Chưa biết' })}
                </h3>
                <ul className="grid list-disc gap-1 pl-5">
                    {open.map((text) => (
                        <li key={text.en}>{say(text)}</li>
                    ))}
                </ul>
            </div>
            <div>
                <h3 className="mb-1 text-lg text-[#ba4374]">
                    {say({ en: 'Next', vi: 'Đi tiếp' })}
                </h3>
                <p className="font-medium">{say(next)}</p>
            </div>
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-base font-medium">
                <p>
                    {t('done.time')}: {minutes}:{seconds}
                </p>
                {again.length > 0 && (
                    <p>
                        {say({
                            en: 'Say these once more',
                            vi: 'Nói lại lần nữa cho quen',
                        })}
                        : <span lang="en">{again.join(' ')}</span>
                    </p>
                )}
            </div>
            <div className="flex flex-wrap gap-3">
                <Link
                    href="/journey/bu-hill"
                    autoFocus
                    className={`${button} bg-[#ba4374] text-white`}
                >
                    {t('back')}
                </Link>
                <button
                    type="button"
                    onClick={onAgain}
                    className={`${button} bg-white`}
                >
                    {t('restart')}
                </button>
            </div>
        </section>
    );
}
