'use client';

/** What lies in front of the player. Ten ways to play, each with its own look. */
import { Shield } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NAMES } from '../data/cast';
import { STATEMENTS } from '../data/culprit';
import type { Card, Desk, Level, Task } from '../data/types';
import { InkButton, Meaning, useGame, answerKey } from './game';
import { Radio } from './radio';
import type { Answer } from './tasks';
import { cn } from '@/lib/utils';

type Props = {
    level: Level;
    desk: Desk;
    /** The question being asked, or none while people talk. */
    task?: Task;
    /** The questions already answered. */
    solved: Task[];
    done: boolean;
    onAnswer: Answer;
    shields: number;
};

/** A new thing on the desk scrolls into sight. */
function useEnd(count: number) {
    const end = useRef<HTMLDivElement>(null);
    useEffect(() => {
        end.current?.scrollIntoView({ block: 'nearest' });
    }, [count]);
    return end;
}

/** "I'll ___ you ___" takes a chosen "call … back" in its two places. */
const fill = (sentence: string, option: string) =>
    option.split(' … ').reduce((s, part) => s.replace('___', part), sentence);

function Phone({ solved }: { solved: Task[] }) {
    const end = useEnd(solved.length);
    return (
        <div className="rounded-[1.6rem] border-[3px] border-[#3b1d4f] bg-[#2b1644] p-2">
            <p className="pb-1 text-center text-xs font-bold text-[#cbb4ee]">
                Parcel shop · 8:20
            </p>
            <div
                lang="en"
                className="grid max-h-44 content-start gap-1.5 overflow-y-auto rounded-2xl bg-[#efe6ff] p-2 text-sm font-bold text-[#3b1d4f]"
            >
                <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-none bg-white px-3 py-1.5">
                    Your parcel has been delivered. 8:05 p.m.
                </p>
                {solved.map(
                    (task) =>
                        task.type === 'choice' && (
                            <div key={task.id} className="grid gap-1.5">
                                <p className="animate-enter w-fit max-w-[85%] justify-self-end rounded-2xl rounded-br-none bg-[#ffd3e5] px-3 py-1.5">
                                    {fill(
                                        task.prompt.en,
                                        task.options[task.answer],
                                    )}
                                </p>
                                {task.reply?.map((line) => (
                                    <p
                                        key={line.en}
                                        className="animate-enter w-fit max-w-[85%] rounded-2xl rounded-bl-none bg-white px-3 py-1.5"
                                    >
                                        {line.en}
                                    </p>
                                ))}
                            </div>
                        ),
                )}
                <div ref={end} />
            </div>
        </div>
    );
}

/** The delivery photo: three things to touch. */
function Photo({
    task,
    onAnswer,
}: {
    task: Extract<Task, { type: 'spot' }>;
    onAnswer: Answer;
}) {
    const { sound } = useGame();
    const t = useTranslations('journey');
    const [found, setFound] = useState<number[]>([]);
    function find(i: number) {
        if (found.includes(i)) return;
        const now = [...found, i];
        setFound(now);
        if (now.length === task.spots.filter((s) => s.right).length)
            onAnswer(true);
        else sound.effect('clue');
    }
    return (
        <figure className="-rotate-1 rounded-md bg-white p-2 shadow-xl">
            <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src="/journey/photo.webp"
                    alt={t('photoAlt')}
                    className="block w-full rounded-sm"
                />
                {task.spots.map((spot, i) => (
                    <button
                        key={spot.label.en}
                        type="button"
                        data-play="spot"
                        aria-label={
                            found.includes(i)
                                ? spot.label.en
                                : t('spot', { n: i + 1 })
                        }
                        onClick={() => find(i)}
                        className={cn(
                            'absolute size-16 -translate-x-1/2 -translate-y-1/2 cursor-zoom-in rounded-full outline-offset-2 focus-visible:outline-3 focus-visible:outline-white',
                            found.includes(i) &&
                                'animate-enter border-[3px] border-[#ffd36b] bg-[#ffd36b]/20',
                        )}
                        style={{
                            left: `${spot.x * 100}%`,
                            top: `${spot.y * 100}%`,
                        }}
                    />
                ))}
            </div>
            <figcaption className="pt-1.5 text-center text-sm font-bold text-[#3b1d4f]">
                <span role="status">
                    {found.length}/{task.spots.length}
                </span>
                {found.map((i) => (
                    <span key={i} lang="en" className="animate-enter block">
                        <Meaning
                            text={task.spots[i].label}
                            className="text-center"
                        />
                    </span>
                ))}
            </figcaption>
        </figure>
    );
}

function Receipt({
    desk,
    task,
    solved,
    done,
    onAnswer,
}: Props & { desk: Extract<Desk, { type: 'paper' }> }) {
    const [picked, setPicked] = useState<{ i: number; times: number }>();
    const asking = task?.type === 'row' ? task : undefined;
    const marked = solved.find((s) => s.type === 'row');
    return (
        <div
            lang="en"
            className="rotate-1 bg-[#fffdf4] px-4 py-3 font-mono text-[0.85rem] font-semibold text-[#3b1d4f] shadow-xl [clip-path:polygon(0_0,100%_0,100%_96%,95%_100%,90%_96%,85%_100%,80%_96%,75%_100%,70%_96%,65%_100%,60%_96%,55%_100%,50%_96%,45%_100%,40%_96%,35%_100%,30%_96%,25%_100%,20%_96%,15%_100%,10%_96%,5%_100%,0_96%)]"
        >
            <p className="border-b-2 border-dashed border-[#b58bb8] pb-1.5 text-center font-bold">
                {desk.title}
            </p>
            <ul className="grid gap-1 py-2">
                {desk.rows.map((row, i) => {
                    const strange =
                        marked?.type === 'row' && marked.answer === i;
                    return (
                        <li key={row}>
                            {asking ? (
                                <InkButton
                                    key={picked?.i === i ? picked.times : 0}
                                    data-play="option"
                                    data-right={answerKey(
                                        i === asking.answer || undefined,
                                    )}
                                    tone={
                                        picked?.i === i
                                            ? i === asking.answer
                                                ? 'right'
                                                : 'wrong'
                                            : 'paper'
                                    }
                                    className="w-full font-mono text-[0.85rem]"
                                    onClick={() => {
                                        if (done) return;
                                        setPicked({
                                            i,
                                            times: (picked?.times ?? 0) + 1,
                                        });
                                        onAnswer(i === asking.answer);
                                    }}
                                >
                                    {row}
                                </InkButton>
                            ) : (
                                <p
                                    className={cn(
                                        'px-1',
                                        strange && 'rounded bg-[#ffe27a] px-1',
                                    )}
                                >
                                    {row}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/** How rattled the person is: it fills with every good question. */
function Nerve({ level, solved }: { level: Level; solved: Task[] }) {
    const t = useTranslations('journey');
    const who = level.scene.actors[0]?.who;
    const last = [...solved]
        .reverse()
        .find((s) => s.reply)
        ?.reply?.at(-1);
    const share = Math.round((solved.length / level.tasks.length) * 100);
    return (
        <div className="grid gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#d9c4f2]">
                <span className="shrink-0">
                    {t('nerve', { name: who ? NAMES[who] : '' })}
                </span>
                <div
                    role="meter"
                    aria-valuenow={share}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={t('nerve', { name: who ? NAMES[who] : '' })}
                    className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-[#3b1d4f] bg-white"
                >
                    <div
                        className="h-full bg-gradient-to-r from-[#ffd36b] to-[#e8468a] transition-[width] duration-700"
                        style={{ width: `${share}%` }}
                    />
                </div>
            </div>
            {last && (
                <p
                    lang="en"
                    className="w-fit rounded-2xl rounded-bl-none bg-[#ffe3b8] px-3 py-1.5 text-sm font-bold text-[#3b1d4f]"
                >
                    {NAMES[last.who]}: {last.en}
                </p>
            )}
        </div>
    );
}

function Lineup({ solved }: { solved: Task[] }) {
    return (
        <ul lang="en" className="grid grid-cols-3 gap-2">
            {(['nam', 'hoa', 'tu'] as const).map((who) => {
                const lit = solved.some(
                    (s) => s.type === 'match' && s.light === who,
                );
                return (
                    <li
                        key={who}
                        className={cn(
                            'rounded-xl border-[2.5px] border-[#3b1d4f] py-1.5 text-center text-sm font-extrabold transition-colors duration-500',
                            lit
                                ? 'bg-[#ffd36b] text-[#3b1d4f]'
                                : 'bg-[#2b1644] text-[#8d74b0]',
                        )}
                    >
                        {lit ? NAMES[who] : '???'}
                    </li>
                );
            })}
        </ul>
    );
}

function Notebook({ solved }: { solved: Task[] }) {
    const end = useEnd(solved.length);
    return (
        <div
            lang="en"
            className="max-h-44 overflow-y-auto rounded-md border-l-[14px] border-[#c2306f] bg-[repeating-linear-gradient(#fffdf4,#fffdf4_27px,#b9c8ee_28px)] px-3 text-[0.95rem] leading-7 font-bold text-[#233a8c] italic shadow-xl"
        >
            <p className="text-[#c2306f]">Case 0805 · Statements</p>
            {solved.map(
                (s) =>
                    s.type === 'gap' && (
                        <p key={s.id} className="animate-enter">
                            {s.prompt.en.replace('___', s.accept[0])}
                        </p>
                    ),
            )}
            <div ref={end} className="h-7" />
        </div>
    );
}

function Posters({ level, solved }: { level: Level; solved: Task[] }) {
    const end = useEnd(solved.length);
    const notes = level.tasks.filter((s) => s.type === 'choice');
    return (
        <div
            lang="en"
            className="flex max-h-40 flex-wrap content-start gap-2 overflow-y-auto rounded-xl bg-[#5a3a2e] p-3"
        >
            {notes.map((note, i) => {
                const read = solved.some((s) => s.id === note.id);
                return (
                    <p
                        key={note.id}
                        className={cn(
                            'w-[calc(50%-0.25rem)] rounded-sm px-2 py-1 text-xs font-bold text-[#3b1d4f] shadow',
                            i % 2
                                ? 'rotate-1 bg-[#fff1a8]'
                                : '-rotate-1 bg-[#d6f1ff]',
                            !read && 'opacity-45',
                        )}
                    >
                        {read && note.type === 'choice'
                            ? fill(note.prompt.en, note.options[note.answer])
                            : '? ? ?'}
                    </p>
                );
            })}
            <div ref={end} />
        </div>
    );
}

function LanLetter({
    desk,
    task,
}: {
    desk: Extract<Desk, { type: 'letter' }>;
    task?: Task;
}) {
    return (
        <div
            lang="en"
            className={cn(
                '-rotate-1 overflow-y-auto rounded-md bg-[#fffdf4] p-3 text-sm font-semibold text-[#3b1d4f] shadow-xl',
                task?.type === 'letter' ? 'max-h-28' : 'max-h-56',
            )}
        >
            {desk.from.map((p) => (
                <Meaning key={p.en} text={p} className="py-0.5" />
            ))}
        </div>
    );
}

function Evidence({ card, stamp }: { card: Card; stamp?: 'fits' | 'no' }) {
    return (
        <>
            <span className="block text-[0.7rem] leading-tight font-extrabold text-[#c2306f] uppercase">
                {card.title.en}
            </span>
            {card.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={`/journey/${card.image}.webp`}
                    alt={card.title.en}
                    className="mt-1 block w-full rounded-sm"
                />
            ) : (
                <span className="mt-1 block text-[0.8rem] leading-snug font-bold">
                    {card.text}
                </span>
            )}
            {stamp && (
                <span
                    className={cn(
                        'font-heading animate-enter absolute right-0.5 bottom-0.5 -rotate-12 rounded border-[3px] bg-white/85 px-1 text-xs font-extrabold uppercase',
                        stamp === 'fits'
                            ? 'border-[#1f7a50] text-[#1f7a50]'
                            : 'border-[#c4264a] text-[#c4264a]',
                    )}
                >
                    {stamp === 'fits' ? 'Fits' : "Doesn't fit"}
                </span>
            )}
        </>
    );
}

const pinned =
    'relative rounded-md border-2 border-[#3b1d4f] bg-[#fffdf4] p-2 text-left text-[#3b1d4f] shadow-lg';

/** The papers of level 10: read them, then tie the two that cannot both be true. */
function Documents({
    desk,
    task,
    solved,
    done,
    onAnswer,
}: Props & { desk: Extract<Desk, { type: 'documents' }> }) {
    const [picked, setPicked] = useState<string[]>([]);
    const [misses, setMisses] = useState(0);
    const linking = task?.type === 'link' ? task : undefined;
    const tied = linking && done;
    const said: Card[] = (['nam', 'hoa', 'tu'] as const).map((who) => ({
        id: `said-${who}`,
        title: { en: `${NAMES[who]} said`, vi: 'Lời khai' },
        text: `"${STATEMENTS[who][who === 'nam' ? 3 : 4].en}"`,
    }));
    // The paper in question is on top and lit.
    const about = task?.id.startsWith('10-') ? task.id.slice(3) : '';
    const shown = linking
        ? [...said, ...desk.cards.filter((c) => c.id !== 'camera')]
        : desk.cards;

    function pick(id: string) {
        if (!linking || done) return;
        const now = picked.includes(id)
            ? picked.filter((p) => p !== id)
            : [...picked, id];
        setPicked(now);
        if (now.length < 2) return;
        const ok = linking.answer.every((a) => now.includes(a));
        onAnswer(ok);
        if (!ok) {
            setMisses(misses + 1);
            setTimeout(() => setPicked([]), 700);
        }
    }

    return (
        <div
            key={misses}
            lang="en"
            className={cn(
                'grid gap-2',
                linking ? 'grid-cols-3' : 'grid-cols-2',
                misses > 0 && !done && 'animate-shake',
            )}
        >
            {shown.map((card) => {
                const read = solved.find((s) => s.id === `10-${card.id}`);
                const stamp =
                    read?.type === 'choice'
                        ? read.answer === 0
                            ? 'fits'
                            : 'no'
                        : undefined;
                const chosen = picked.includes(card.id);
                if (
                    card.id === 'camera' &&
                    task?.id !== '10-camera' &&
                    !solved.some((s) => s.id === '10-camera')
                )
                    return (
                        <div key={card.id} className={cn(pinned, 'opacity-60')}>
                            <Evidence card={card} />
                        </div>
                    );
                return linking ? (
                    <button
                        key={card.id}
                        type="button"
                        data-play="card"
                        data-right={answerKey(
                            linking.answer.includes(card.id) || undefined,
                        )}
                        aria-pressed={chosen}
                        onClick={() => pick(card.id)}
                        className={cn(
                            pinned,
                            'cursor-pointer focus-visible:outline-3 focus-visible:outline-[#e8468a]',
                            chosen && 'border-[#c4264a] ring-4 ring-[#c4264a]',
                            tied && chosen && 'bg-[#ffe1e6]',
                        )}
                    >
                        <Evidence card={card} stamp={stamp} />
                    </button>
                ) : (
                    <div
                        key={card.id}
                        className={cn(
                            pinned,
                            about === card.id && 'ring-4 ring-[#ffd36b]',
                        )}
                    >
                        <Evidence card={card} stamp={stamp} />
                    </div>
                );
            })}
        </div>
    );
}

/** The cork board of level 11: every conclusion ties another string. */
function CorkBoard({
    desk,
    solved,
}: {
    desk: Extract<Desk, { type: 'board' }>;
    solved: Task[];
}) {
    const [said, mine, camera, other] = desk.cards;
    const strings = [
        { id: '11-1', from: [25, 25], to: [75, 25] },
        { id: '11-2', from: [75, 25], to: [25, 75] },
        { id: '11-3', from: [25, 75], to: [75, 75] },
    ];
    return (
        <div
            lang="en"
            className="relative rounded-xl border-[6px] border-[#7a3b32] bg-[#d9914f] p-2"
        >
            {/* Behind the cards, so that a string never crosses the words. */}
            <svg
                aria-hidden
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 size-full"
            >
                {strings.map(
                    (s) =>
                        solved.some((x) => x.id === s.id) && (
                            <line
                                key={s.id}
                                x1={s.from[0]}
                                y1={s.from[1]}
                                x2={s.to[0]}
                                y2={s.to[1]}
                                stroke="#d61f5f"
                                strokeWidth="4"
                                vectorEffect="non-scaling-stroke"
                                pathLength="1"
                                className="journey-string"
                            />
                        ),
                )}
            </svg>
            <div className="relative grid grid-cols-2 gap-6">
                {[said, mine, camera, other].map((card, i) => (
                    <div
                        key={card.id}
                        className={cn(pinned, i % 2 ? 'rotate-1' : '-rotate-1')}
                    >
                        <span
                            aria-hidden
                            className="absolute -top-1.5 left-1/2 size-3 rounded-full bg-[#e8468a] shadow"
                        />
                        <Evidence card={card} />
                    </div>
                ))}
            </div>
        </div>
    );
}

/** The Fox's three cards and what is left of Bu's guard. */
function Trial({
    level,
    solved,
    shields,
}: {
    level: Level;
    solved: Task[];
    shields: number;
}) {
    const t = useTranslations('journey');
    return (
        <div className="flex items-center justify-between gap-3 rounded-xl border-[2.5px] border-[#3b1d4f] bg-[#3b1d4f] px-3 py-2">
            <ol aria-label={t('rounds')} className="flex gap-1.5">
                {level.tasks.map((task, i) => (
                    <li
                        key={task.id}
                        className={cn(
                            'font-heading grid h-12 w-8 place-items-center rounded-md border-2 border-[#fff6e6] text-lg font-extrabold transition-transform duration-500',
                            solved.some((s) => s.id === task.id)
                                ? '[transform:rotateY(360deg)] bg-[#fff6e6] text-[#c2306f]'
                                : 'bg-[#c2306f] text-[#fff6e6]',
                        )}
                    >
                        {solved.some((s) => s.id === task.id) ? '✓' : i + 1}
                    </li>
                ))}
            </ol>
            <div
                role="status"
                aria-label={t('shields', { n: shields })}
                className="flex gap-1"
                data-shields={shields}
            >
                {[1, 2, 3].map((n) => (
                    <Shield
                        key={n}
                        className={cn(
                            'size-8 transition-all',
                            n <= shields
                                ? 'fill-[#ffd36b] text-[#ffd36b]'
                                : 'scale-75 text-[#7a5a9a]',
                        )}
                    />
                ))}
            </div>
        </div>
    );
}

export function DeskView(props: Props) {
    const { level, desk, task, solved, done, onAnswer } = props;
    if (task?.type === 'spot') return <Photo task={task} onAnswer={onAnswer} />;
    let view: ReactNode = null;
    switch (desk.type) {
        case 'message':
            view = <Phone solved={solved} />;
            break;
        case 'paper':
            view = <Receipt key={task?.id} {...props} desk={desk} />;
            break;
        case 'interrogate':
            view = <Nerve level={level} solved={solved} />;
            break;
        case 'lineup':
            view = <Lineup solved={solved} />;
            break;
        case 'radio':
            view = (
                <Radio
                    key={task?.type === 'mark' ? task.id : 'radio'}
                    stations={desk.stations}
                    revealed={solved.length >= level.tasks.length}
                    mark={
                        task?.type === 'mark'
                            ? {
                                  who: task.who,
                                  answer: task.answer,
                                  done,
                                  onAnswer,
                              }
                            : undefined
                    }
                />
            );
            break;
        case 'call':
            view = (
                <Radio
                    phone
                    stations={[{ who: 'caller', lines: desk.lines }]}
                    revealed={
                        solved.filter((s) => s.type === 'choice').length >= 5
                    }
                />
            );
            break;
        case 'notebook':
            view = <Notebook solved={solved} />;
            break;
        case 'posters':
            view =
                task?.type === 'sort' ? null : (
                    <Posters level={level} solved={solved} />
                );
            break;
        case 'letter':
            view = <LanLetter desk={desk} task={task} />;
            break;
        case 'documents':
            view = <Documents {...props} desk={desk} />;
            break;
        case 'board':
            view = <CorkBoard desk={desk} solved={solved} />;
            break;
        case 'trial':
            view = (
                <Trial level={level} solved={solved} shields={props.shields} />
            );
            break;
    }
    return view;
}
