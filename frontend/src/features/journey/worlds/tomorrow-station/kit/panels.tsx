/** What is written over the picture in every chapter of this world. All of it is large. */
import { Check, Lightbulb, Timer, X } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRef, type ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Line, Text } from '../../../data/types';
import { Key } from '../../../street/components/key';
import { useFrames } from '../../../street/hooks/use-frames';
import { useMeanings } from '../../../street/hooks/use-meanings';
import { digitOf, useKeys, useWords } from './hooks';
import { text, type Reason } from './words';

/** A click must not take the keys away from the game. */
export const keepFocus = (event: React.MouseEvent) => event.preventDefault();

const words = {
    because: text('Why', 'Vì sao đúng'),
    notYet: text('Not yet', 'Chưa đúng'),
    title: text('The story so far', 'Chuyện tới đâu rồi?'),
    known: text('You know now', 'Đã biết'),
    open: text('You do not know yet', 'Chưa biết'),
    next: text('Next', 'Việc tiếp'),
    again: text('Sentences to see again', 'Câu nên xem lại'),
    none: text('None. Well done!', 'Không có. Giỏi lắm!'),
};

/** The reason after an answer, right or wrong. */
export function Why({
    reason,
    side = 'left',
}: {
    reason?: Reason & { n: number };
    side?: 'left' | 'right';
}) {
    const say = useWords();
    if (!reason) return null;
    const { right, text: why, line, title, n } = reason;
    return (
        <section
            key={n}
            role="status"
            data-written
            data-why={right ? 'right' : 'wrong'}
            className={`${plate} animate-enter absolute top-24 z-10 grid w-80 gap-2 px-4 py-3 leading-snug text-[#351d2d] ${side === 'left' ? 'left-4' : 'right-4'} ${right ? 'bg-[#dff3da]' : 'bg-[#ffe3d6]'}`}
        >
            <h3 className="flex items-center gap-2 text-base">
                <span
                    className={`grid size-6 place-items-center rounded-full text-white ${right ? 'bg-[#1f8a54]' : 'bg-[#c8442f]'}`}
                >
                    {right ? (
                        <Check
                            aria-hidden
                            strokeWidth={3.5}
                            className="size-4"
                        />
                    ) : (
                        <X aria-hidden strokeWidth={3.5} className="size-4" />
                    )}
                </span>
                {say(title ?? (right ? words.because : words.notYet))}
            </h3>
            {line && (
                <p className="text-lg">
                    <span lang="en">{line.en}</span>
                    <span
                        lang="vi"
                        className="block text-base font-medium opacity-80"
                    >
                        {line.vi}
                    </span>
                </p>
            )}
            <p className="flex gap-2 text-base font-semibold">
                <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0" />
                {say(why)}
            </p>
        </section>
    );
}

/** What the radio said. It stays there, because nobody should have to remember it. */
export function RadioCard({
    title,
    line,
    meaning,
    hint,
    children,
}: {
    title: Text;
    line: Line;
    meaning: boolean;
    hint?: Text;
    children?: ReactNode;
}) {
    const say = useWords();
    const both = useMeanings();
    return (
        <section
            data-written
            className={`${plate} animate-enter absolute right-4 bottom-4 z-10 grid w-92 gap-2 bg-[#fff4e6] px-4 py-3 leading-snug text-[#351d2d]`}
        >
            <h3 className="text-base text-[#ba4374]">{say(title)}</h3>
            <p lang="en" className="text-xl">
                {line.en}
            </p>
            {meaning && both && (
                <p lang="vi" className="text-base font-medium opacity-80">
                    {line.vi}
                </p>
            )}
            {hint && <p className="text-base font-semibold">{say(hint)}</p>}
            {children}
        </section>
    );
}

export type Option = { id: string; label: ReactNode; note?: ReactNode };
/** Choose one, with the number keys or the mouse. */
export function Choice({
    title,
    children,
    options,
    onPick,
    covered,
    tried = [],
    wide,
}: {
    title: ReactNode;
    children?: ReactNode;
    options: readonly Option[];
    onPick: (id: string) => void;
    covered: boolean;
    /** These were wrong already. */
    tried?: readonly string[];
    wide?: boolean;
}) {
    useKeys((code) => {
        const index = digitOf(code);
        const option = index === undefined ? undefined : options[index];
        if (option && !tried.includes(option.id)) onPick(option.id);
    }, covered);
    if (covered) return null;
    return (
        <section
            data-written
            data-choice
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 grid -translate-x-1/2 gap-3 bg-[#fff4e6] px-5 pt-4 pb-5 text-[#351d2d] ${wide ? 'w-[min(66rem,calc(100%-2rem))]' : 'w-[min(50rem,calc(100%-2rem))]'}`}
        >
            <h3 className="text-xl leading-snug">{title}</h3>
            {children}
            <div
                className={`grid gap-2.5 ${options.length > 3 && !wide ? 'grid-cols-2' : ''}`}
                style={
                    wide
                        ? {
                              gridTemplateColumns: `repeat(${Math.min(3, options.length)}, minmax(0, 1fr))`,
                          }
                        : undefined
                }
            >
                {options.map(({ id, label, note }, index) => (
                    <button
                        key={id}
                        type="button"
                        data-option={id}
                        disabled={tried.includes(id)}
                        onMouseDown={keepFocus}
                        onClick={() => onPick(id)}
                        className={`${button} flex items-center gap-3 bg-white text-left text-lg leading-snug disabled:pointer-events-none disabled:line-through disabled:opacity-40`}
                    >
                        <Key>{index + 1}</Key>
                        <span>
                            {label}
                            {note && (
                                <span className="block text-base font-medium opacity-75">
                                    {note}
                                </span>
                            )}
                        </span>
                    </button>
                ))}
            </div>
        </section>
    );
}

/** Minutes and seconds that are left. Turns red near the end. */
export function Countdown({
    label,
    left,
    red = 20,
}: {
    label: Text;
    left: () => number | undefined;
    red?: number;
}) {
    const box = useRef<HTMLDivElement>(null);
    const number = useRef<HTMLSpanElement>(null);
    const say = useWords();
    useFrames(() => {
        const now = left();
        if (!box.current || !number.current) return;
        box.current.style.visibility = now === undefined ? 'hidden' : 'visible';
        if (now === undefined) return;
        const whole = Math.ceil(now);
        number.current.textContent = `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
        box.current.style.background = now < red ? '#ffb3a1' : '#fff4e6';
    });
    return (
        <div
            ref={box}
            data-written
            className={`${plate} absolute top-20 right-4 z-10 flex items-center gap-2 px-3 py-2 text-[#351d2d]`}
        >
            <Timer aria-hidden className="size-6" />
            <span className="text-base">{say(label)}</span>
            <span ref={number} className="text-2xl tabular-nums" />
        </div>
    );
}

/** A short word at the bottom: what you can press now. */
export const Hint = ({ children }: { children: ReactNode }) => (
    <p
        data-written
        className={`${plate} absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 bg-[#fbd452] px-4 py-2.5 text-lg text-[#351d2d]`}
    >
        {children}
    </p>
);

/** The card in the end: what you know, what you do not know, and where it goes on. */
export function Result({
    time,
    known,
    open,
    next,
    again,
    onAgain,
    children,
}: {
    time: number;
    known: readonly Text[];
    open?: readonly Text[];
    next: Text;
    /** Sentences that went wrong at first. */
    again: readonly string[];
    onAgain: () => void;
    children?: ReactNode;
}) {
    const t = useTranslations('journey.street');
    const say = useWords();
    const minutes = Math.floor(time / 60);
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    return (
        <section
            aria-label={say(words.title)}
            data-written
            className={`${plate} animate-enter absolute top-1/2 right-[5%] z-20 grid max-h-[92%] w-104 -translate-y-1/2 gap-3.5 overflow-auto bg-[#fff4e6] p-6 leading-snug text-[#351d2d]`}
        >
            <h2 className="text-3xl">{say(words.title)}</h2>
            {children}
            <div>
                <h3 className="mb-1 text-lg text-[#1d7a72]">
                    {say(words.known)}
                </h3>
                <ul className="grid list-disc gap-1 pl-5 font-medium">
                    {known.map((each) => (
                        <li key={each.en}>{say(each)}</li>
                    ))}
                </ul>
            </div>
            {open && (
                <div className="rounded-md bg-[#fbd452] p-3">
                    <h3 className="mb-1 text-lg">{say(words.open)}</h3>
                    <ul className="grid list-disc gap-1 pl-5">
                        {open.map((each) => (
                            <li key={each.en}>{say(each)}</li>
                        ))}
                    </ul>
                </div>
            )}
            <div>
                <h3 className="mb-1 text-lg text-[#ba4374]">
                    {say(words.next)}
                </h3>
                <p className="font-medium">{say(next)}</p>
            </div>
            <div className="border-t-2 border-dashed border-[#351d2d]/30 pt-3 text-base font-medium">
                <p>
                    {t('done.time')}: {minutes}:{seconds}
                </p>
                <p>
                    {say(words.again)}:{' '}
                    {again.length ? (
                        <span lang="en">{again.join(' ')}</span>
                    ) : (
                        say(words.none)
                    )}
                </p>
            </div>
            <div className="flex flex-wrap gap-3">
                <Link
                    href="/journey/tomorrow-station"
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

/** The left page of the notebook: what you found, in the order you found it. */
export function Found({
    empty,
    list,
}: {
    empty: Text;
    list: readonly { title?: Text; line?: Line; note?: Text }[];
}) {
    const say = useWords();
    if (!list.length)
        return <p className="text-base font-medium">{say(empty)}</p>;
    return (
        <ul className="grid gap-3.5 leading-snug">
            {list.map(({ title, line, note }) => (
                <li key={(line ?? note ?? title)!.en} className="grid gap-0.5">
                    {title && (
                        <h3 className="text-base text-[#ba4374]">
                            {say(title)}
                        </h3>
                    )}
                    {line && (
                        <p className="font-semibold">
                            <span lang="en">“{line.en}”</span>
                            <span
                                lang="vi"
                                className="block text-base font-medium opacity-70"
                            >
                                {line.vi}
                            </span>
                        </p>
                    )}
                    {note && (
                        <p className="text-base font-medium">{say(note)}</p>
                    )}
                </li>
            ))}
        </ul>
    );
}
