/** Panels every chapter of the train uses: the time, a reason, answers to choose, and a page to read. */
import { Check, CornerDownLeft, Lightbulb, X } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Text } from '../../../../data/types';
import type { Game } from '../../../../street/chapter';
import { WordBar } from '../../../../street/components/word-bar';
import { useFrames } from '../../../../street/hooks/use-frames';
import { useMeanings } from '../../../../street/hooks/use-meanings';
import type { Asking, Reason } from '../engine/asking';
import type { TrainRun } from '../engine/look';
import { questionOf, type Pick } from '../logic/ask';
import { clockOf } from '../logic/time';

export const useLang = () => (useLocale() === 'en' ? 'en' : 'vi');

/** Keys without the modifiers, while nothing covers the game. */
export function useKeys(on: boolean, press: (code: string) => void) {
    const hear = useEffectEvent((event: KeyboardEvent) => {
        if (!on || event.repeat) return;
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        press(event.code);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => hear(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
}
/** Everything in the run is read again after an event, and when `also` is another value. */
export function useRun(game: Game, also: () => unknown) {
    const [, again] = useState(0);
    const [last, setLast] = useState(also);
    useEffect(
        () =>
            game.street.listen((event) => {
                if (event.type === 'step' || event.type === 'near') return;
                again((n) => n + 1);
            }),
        [game.street],
    );
    useFrames(() => {
        const now = also();
        if (now !== last) setLast(now);
    });
    return () => again((n) => n + 1);
}

/** The time on the train, always in sight. */
export function Time({
    run,
    children,
}: {
    run: TrainRun;
    children?: ReactNode;
}) {
    const lang = useLang();
    const [text, setText] = useState(() => clockOf(run.train.minutes));
    useFrames(() => {
        const now = clockOf(run.train.minutes);
        if (now !== text) setText(now);
    });
    return (
        <div
            data-written
            className="absolute top-20 left-4 z-10 grid justify-items-start gap-2"
        >
            <p
                aria-label={
                    lang === 'vi' ? 'Giờ trên tàu' : 'Time on the train'
                }
                className="rounded-lg border-[3px] border-[#351d2d] bg-[#1d1030] px-3.5 pt-1.5 pb-1 font-mono text-4xl leading-none font-bold text-[#ffb648] shadow-[0_4px_0_#351d2d]"
            >
                {text}
            </p>
            {children}
        </div>
    );
}

const KINDS = {
    true: {
        Icon: Check,
        color: 'bg-[#1f7a4d]',
        title: { en: 'Right', vi: 'Đúng rồi' },
    },
    false: {
        Icon: X,
        color: 'bg-[#b8435a]',
        title: { en: 'Not yet', vi: 'Chưa đúng' },
    },
    undefined: {
        Icon: Lightbulb,
        color: 'bg-[#5b4a9c]',
        title: { en: 'Bu thinks', vi: 'Bu nghĩ' },
    },
};
/** Why it was right, what was the matter with it, or what Bu makes of it. */
export function Why({ reason }: { reason?: Reason }) {
    const lang = useLang();
    if (!reason) return null;
    const { right, text, n } = reason;
    const { Icon, color, title } = KINDS[`${right}`];
    return (
        <aside
            key={n}
            role="status"
            data-written
            className={`${plate} animate-enter absolute top-40 right-4 z-20 w-80 bg-[#fff4e6] text-[#351d2d]`}
        >
            <p
                className={`flex items-center gap-2 rounded-t-sm px-3.5 py-1.5 text-base text-white ${color}`}
            >
                <Icon className="size-5" />
                {title[lang]}
            </p>
            <p className="px-3.5 py-2.5 text-lg leading-snug font-semibold">
                {text[lang]}
            </p>
        </aside>
    );
}
/** The reason goes by itself when its time is over. */
export function Reasons({ asking, off }: { asking: Asking; off: boolean }) {
    const [reason, setReason] = useState(asking.reason);
    useFrames(() => {
        if (asking.reason !== reason) setReason(asking.reason);
    });
    return off ? null : <Why reason={reason} />;
}

/** Say one of these: with its number, or the arrows and Enter. */
export function Choose({
    pick,
    covered,
    onSay,
}: {
    pick: Pick;
    covered: boolean;
    onSay: (index: number) => void;
}) {
    const lang = useLang();
    const [at, setAt] = useState<number>();
    const { options, asked, why } = pick;
    useKeys(!covered, (code) => {
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
        if (digit && Number(digit[1]) <= options.length)
            onSay(Number(digit[1]) - 1);
        else if (code === 'ArrowDown')
            setAt(at === undefined ? 0 : (at + 1) % options.length);
        else if (code === 'ArrowUp')
            setAt(((at ?? 0) + options.length - 1) % options.length);
        else if (code === 'Enter' && at !== undefined) onSay(at);
    });
    if (covered) return null;
    return (
        <section
            aria-label={asked[lang]}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(50rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 pt-3 pb-4 text-[#351d2d]`}
        >
            <p className="mb-2.5 flex flex-wrap items-baseline gap-x-3 text-base leading-snug">
                <span className="rounded-md bg-[#fbd452] px-2 py-0.5">
                    {asked[lang]}
                </span>
                <span className="font-semibold">{why[lang]}</span>
            </p>
            <div className="grid gap-2">
                {options.map(({ en }, i) => (
                    <button
                        key={en}
                        type="button"
                        lang="en"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => onSay(i)}
                        className={`${button} flex items-center gap-3 px-3 pt-2 pb-2 text-left text-xl ${at === i ? 'bg-[#f2a3c0]' : 'bg-white'}`}
                    >
                        <span className="grid size-7 shrink-0 place-items-center rounded-md border-2 border-[#351d2d] bg-[#fbd452] text-base">
                            {i + 1}
                        </span>
                        {en}
                    </button>
                ))}
            </div>
        </section>
    );
}

/** The sentence or the answers that are wanted now, and the reason for the last ones. */
export function Asked({
    game,
    asking,
    hides,
    onDone,
}: {
    game: Game;
    asking: Asking;
    hides: boolean;
    onDone: () => void;
}) {
    const { sound } = game;
    const { ask, pick } = asking;
    return (
        <>
            <Reasons asking={asking} off={hides} />
            {ask && (
                <WordBar
                    key={ask.id}
                    question={questionOf(ask)}
                    covered={hides}
                    onPick={() => sound.effect('tap')}
                    onAsk={(pieces) => {
                        const result = asking.answer(pieces);
                        if (!result) return;
                        sound.effect(result.right ? 'right' : 'tap');
                        if (result.right)
                            game.built(result.said, result.misses);
                        game.help(result.page);
                        onDone();
                    }}
                    limit={() => asking.limit}
                />
            )}
            {pick && (
                <Choose
                    key={pick.id}
                    pick={pick}
                    covered={hides}
                    onSay={(index) => {
                        const result = asking.say(index);
                        if (!result) return;
                        sound.effect(result.right ? 'right' : 'tap');
                        onDone();
                    }}
                />
            )}
        </>
    );
}

/** Enter goes on. */
export function Next({
    on,
    onNext,
    children,
}: {
    on: boolean;
    onNext: () => void;
    children?: ReactNode;
}) {
    const lang = useLang();
    useKeys(on, (code) => {
        if (code === 'Enter' || code === 'NumpadEnter' || code === 'KeyE')
            onNext();
    });
    return (
        <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onNext}
            className={`${button} flex items-center gap-2 justify-self-end bg-[#ba4374] px-5 text-lg text-white`}
        >
            {children ?? (lang === 'vi' ? 'Tiếp' : 'Go on')}
            <CornerDownLeft className="size-4" />
        </button>
    );
}

/** English to read, large. Its meaning only where that gives nothing away. */
export function Written({
    title,
    text,
    meaning,
    children,
}: {
    title: Text;
    text: string;
    meaning?: string;
    children?: ReactNode;
}) {
    const lang = useLang();
    const meanings = useMeanings();
    return (
        <section
            aria-label={title[lang]}
            data-written
            className="animate-enter absolute top-36 left-4 z-10 w-92 rounded-sm border-[3px] border-[#351d2d] bg-[#fffaf0] p-4 text-[#351d2d] shadow-[0_5px_0_#351d2d]"
        >
            <h3 className="mb-1.5 text-base text-[#ba4374]">{title[lang]}</h3>
            <p lang="en" className="text-xl leading-snug font-bold">
                {text}
            </p>
            {meaning && meanings && (
                <p
                    lang="vi"
                    className="mt-1.5 text-base leading-snug font-medium"
                >
                    {meaning}
                </p>
            )}
            {children}
        </section>
    );
}

/** What you know in the end, what is still open, and the way back. */
export function Card({
    title,
    world,
    picture,
    known,
    open,
    extra,
    time,
    again,
    onAgain,
}: {
    title: Text;
    world: string;
    picture: string;
    known: readonly Text[];
    open: Text;
    extra?: ReactNode;
    /** Seconds. */
    time: number;
    /** Sentences that did not work at once. */
    again: readonly string[];
    onAgain: () => void;
}) {
    const lang = useLang();
    const vi = lang === 'vi';
    return (
        <section
            aria-label={title[lang]}
            data-written
            className={`${plate} animate-enter absolute top-1/2 left-[5%] z-20 grid max-h-[92%] w-[30rem] -translate-y-1/2 gap-3.5 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d]`}
        >
            <h2 className="text-3xl">{title[lang]}</h2>
            <div>
                <h3 className="mb-1.5 text-lg text-[#1d7a72]">
                    {vi ? 'Bu đã biết' : 'What Bu knows'}
                </h3>
                <div className="flex items-start gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={`/journey/${picture}.webp`}
                        alt=""
                        className={`${plate} h-24 w-20 shrink-0 bg-[#d9cbe8] object-cover object-top`}
                    />
                    <ul className="grid list-disc gap-1 pl-4 text-base font-medium">
                        {known.map((each) => (
                            <li key={each.en}>{each[lang]}</li>
                        ))}
                    </ul>
                </div>
            </div>
            <div className="rounded-md bg-[#fbd452] p-3">
                <h3 className="mb-1 text-lg">
                    {vi ? 'Còn chưa rõ' : 'Still open'}
                </h3>
                <p className="text-base">{open[lang]}</p>
            </div>
            {extra}
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-base font-medium">
                <p>
                    {vi ? 'Thời gian' : 'Time'}: {Math.floor(time / 60)}:
                    {String(Math.floor(time % 60)).padStart(2, '0')}
                </p>
                <p>
                    {vi ? 'Câu nên xem lại' : 'Sentences to look at again'}:{' '}
                    <span lang="en">
                        {again.length
                            ? again.join(' ')
                            : vi
                              ? 'Không có câu nào'
                              : 'None'}
                    </span>
                </p>
            </div>
            <div className="flex flex-wrap gap-3">
                <Link
                    href={world}
                    className={`${button} bg-[#ba4374] text-white`}
                >
                    {vi ? 'Về bản đồ' : 'Back to the map'}
                </Link>
                <button
                    type="button"
                    onClick={onAgain}
                    className={`${button} bg-white`}
                >
                    {vi ? 'Chơi lại' : 'Play again'}
                </button>
            </div>
        </section>
    );
}
