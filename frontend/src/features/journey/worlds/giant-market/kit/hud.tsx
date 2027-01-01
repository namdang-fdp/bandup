import { Check, CornerDownLeft, Volume2, X } from 'lucide-react';
import { useLocale } from 'next-intl';
import {
    useEffect,
    useEffectEvent,
    useReducer,
    useState,
    type ReactNode,
} from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Line, Text } from '../../../data/types';
import type { Game } from '../../../street/chapter';
import { WordBar } from '../../../street/components/word-bar';
import type { StreetState } from '../../../street/engine/state';
import { questionOf, type Pick3 } from './task';
import type { TaleRun, Told } from './tale';
import { words } from './words';

export const useText = () => {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    return (text: Text) => text[locale];
};

/** Draws again when something of the tale is different. */
export function useTurn(street: Pick<StreetState, 'listen'>) {
    const [, next] = useReducer((n: number) => n + 1, 0);
    useEffect(
        () =>
            street.listen(({ type }) => {
                if (type === 'turn') next();
            }),
        [street],
    );
}

/** Seconds that the reason of a right answer stays. */
const STAYS = 11;

/** What you are asked, and why your last answer was right or wrong. */
export function Tasks({
    game,
    covered,
}: {
    game: Game<TaleRun>;
    covered: boolean;
}) {
    const { street, run, sound } = game;
    const { tale } = run;
    useTurn(street);
    const { task, verdict } = tale;
    const answer = (pieces: readonly string[]) => tale.answer(pieces);
    if (covered) return null;
    const told =
        verdict &&
        (task ? verdict.task === task.id : verdict.right || verdict.done)
            ? verdict
            : undefined;
    return (
        <>
            {told && (
                <Reason
                    key={told.n}
                    told={told}
                    above={!!task}
                    onDone={() => tale.forget()}
                />
            )}
            {task?.kind === 'say' && (
                <WordBar
                    key={task.id}
                    question={questionOf(task)}
                    covered={false}
                    onPick={() => sound.effect('tap')}
                    onAsk={answer}
                    limit={() => tale.limit}
                />
            )}
            {task?.kind === 'pick' && (
                <Choose
                    key={task.id}
                    task={task}
                    onPick={(text) => answer([text])}
                />
            )}
        </>
    );
}

function Reason({
    told: { right, free, done: acted, said, meaning, reason },
    above,
    onDone,
}: {
    told: Told;
    above: boolean;
    onDone: () => void;
}) {
    const text = useText();
    const done = useEffectEvent(onDone);
    useEffect(() => {
        if (!right && !acted) return;
        const timer = setTimeout(() => done(), STAYS * 1000);
        return () => clearTimeout(timer);
    }, [right, acted]);
    const color = right ? '#1d7a72' : free ? '#b0640c' : '#b8303e';
    return (
        <div
            role="status"
            data-written
            data-reason={right ? 'right' : free ? 'free' : 'wrong'}
            className={`${plate} journey-pop pointer-events-none absolute left-1/2 z-20 w-[min(52rem,calc(100%-2rem))] -translate-x-1/2 bg-white px-4 py-2 text-[17px] leading-snug text-[#351d2d] ${above ? 'bottom-[14.25rem]' : 'bottom-4'}`}
        >
            <p className="flex flex-wrap items-center gap-x-2">
                <span
                    className="flex items-center gap-1 font-bold"
                    style={{ color }}
                >
                    {right ? (
                        <Check aria-hidden className="size-5" strokeWidth={3} />
                    ) : (
                        <X aria-hidden className="size-5" strokeWidth={3} />
                    )}
                    {text(
                        right ? words.right : free ? words.almost : words.wrong,
                    )}
                </span>
                <span lang="en" className="font-bold">
                    {said}
                </span>
                {meaning && <span lang="vi">({meaning})</span>}
            </p>
            <p className="font-medium">{text(reason)}</p>
        </div>
    );
}

/** Three things to choose from, with the number keys or the mouse. */
function Choose({
    task,
    onPick,
}: {
    task: Pick3;
    onPick: (text: string) => void;
}) {
    const text = useText();
    const [tried, setTried] = useState<readonly string[]>([]);
    const { options, item, why, frame } = task;
    function choose(at: number) {
        const option = options[at];
        if (!option || tried.includes(option.text)) return;
        if (!option.right) setTried([...tried, option.text]);
        onPick(option.text);
    }
    const press = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey || event.repeat)
            return;
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
        if (digit) choose(Number(digit[1]) - 1);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
    const [before, after] = frame?.split('___') ?? [];
    return (
        <section
            aria-label={text(words.choose)}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(52rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 pt-3 pb-3.5 text-[#351d2d]`}
        >
            <p className="mb-2 flex flex-wrap items-baseline gap-x-3 text-[17px] leading-snug">
                <span className="rounded-md bg-[#fbd452] px-1.5 py-0.5">
                    {text(item)}
                </span>
                <span className="font-semibold">{text(why)}</span>
            </p>
            {frame && (
                <p lang="en" className="mb-2.5 text-xl leading-tight">
                    {before}
                    <span className="mx-1 inline-block min-w-16 border-b-4 border-dotted border-[#ba4374]" />
                    {after}
                </p>
            )}
            <div className="flex flex-wrap gap-2.5">
                {options.map(({ text: option }, i) => (
                    <button
                        key={option}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => choose(i)}
                        disabled={tried.includes(option)}
                        className={`${button} flex flex-1 items-center justify-center gap-2.5 bg-white py-3 text-xl disabled:opacity-40`}
                    >
                        <span className="text-[15px] opacity-60">{i + 1}</span>
                        <span lang="en">{option}</span>
                    </button>
                ))}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-base opacity-75">
                <CornerDownLeft aria-hidden className="size-4" />
                {text(words.choose)}
            </p>
        </section>
    );
}

/** What somebody calls, only in English. It stays until you have done it. */
export function Called({
    who,
    line,
    how,
    say,
    children,
}: {
    who: Text;
    line: Line;
    /** What to do with the keys. */
    how: Text;
    say: (lines: readonly Line[]) => void;
    children?: ReactNode;
}) {
    const text = useText();
    return (
        <section
            data-written
            className={`${plate} journey-pop absolute top-24 left-1/2 z-10 w-[min(44rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 py-2.5 text-[#351d2d]`}
        >
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => say([line])}
                    className="flex shrink-0 items-center gap-1.5 rounded-md border-2 border-[#351d2d] bg-[#fbd452] px-2 py-1 text-base font-bold"
                >
                    <Volume2 aria-hidden className="size-5" />
                    {text(who)}
                </button>
                <p lang="en" className="flex-1 text-[22px] leading-tight">
                    {line.en}
                </p>
                {children}
            </div>
            <p className="mt-1 text-base">{text(how)}</p>
        </section>
    );
}
