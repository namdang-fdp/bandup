import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Line } from '../../../data/types';
import type { HudProps } from '../../../street/chapter';
import { Tasks, useText, useTurn } from '../kit/hud';
import { End, Said } from '../kit/pages';
import { ERASERS, type BossRun } from './run';
import { COLORS } from './scene';
import { ALL, letterOf, outcome, REQUEST_VI, said, SIGNED } from './talk';

const words = {
    erasers: { en: 'Erasers', vi: 'Cục tẩy' },
    shield: {
        en: 'They take a plane or a wrong answer for you.',
        vi: 'Đỡ cho Bu một chiếc máy bay hay một câu sai.',
    },
    needs: { en: 'The letter needs', vi: 'Thư cần' },
    jump: {
        en: 'Go under the right sheet and jump on it with Space. Red stripe: a plane comes!',
        vi: 'Chạy tới tờ đúng, bấm phím cách để nhảy lên. Vệt đỏ là máy bay sắp lao tới!',
    },
    missing: { en: 'One word is missing', vi: 'Thiếu một chữ' },
    fetch: {
        en: 'Take the right word from the ground with E. Ink makes you slow.',
        vi: 'Nhặt chữ đúng dưới đất bằng E. Giẫm phải mực thì đi chậm.',
    },
    throw: {
        en: 'Run to the page and press E to throw it.',
        vi: 'Chạy tới trang giấy rồi bấm E để ném lên.',
    },
    ask: { en: 'Ask for this', vi: 'Nhờ xưởng' },
    chase: {
        en: 'Run over the words in the right order. A word that does not fit yet slips away, nothing else happens.',
        vi: 'Chạy qua các chữ theo đúng thứ tự trong câu. Chữ chưa hợp sẽ trượt đi, không mất gì.',
    },
    letter: { en: "Bu's letter", vi: 'Lá thư của Bu' },
    factory: { en: 'From the factory', vi: 'Thư của xưởng' },
    ticket: {
        en: 'A piece of an old train ticket',
        vi: 'Một mảnh vé tàu cũ',
    },
    seconds: { en: 'seconds', vi: 'giây' },
} as const;

function Erasers({ run }: { run: BossRun }) {
    const text = useText();
    return (
        <aside
            data-written
            className={`${plate} absolute top-20 left-6 z-10 w-[21rem] bg-[#fff4e6] px-3.5 py-2.5 text-[#351d2d]`}
        >
            <div className="mb-1.5 flex items-center gap-2">
                <p className="mr-auto text-lg font-bold">
                    {text(words.erasers)}: {run.erasers}/{ERASERS}
                </p>
                {Array.from({ length: ERASERS }, (_, i) => (
                    <span
                        key={i}
                        className={`flex h-7 w-12 overflow-hidden rounded-md border-2 border-[#351d2d] transition-all duration-500 ${i < run.erasers ? '' : 'scale-75 opacity-20'}`}
                    >
                        <span className="flex-1 bg-[#4f8fc4]" />
                        <span className="flex-1 bg-[#f2a3c0]" />
                    </span>
                ))}
            </div>
            <p className="text-base leading-tight">{text(words.shield)}</p>
        </aside>
    );
}

function Panel({
    title,
    how,
    children,
}: {
    title: string;
    how: string;
    children: ReactNode;
}) {
    return (
        <section
            data-written
            className={`${plate} journey-pop absolute top-[12.75rem] left-6 z-10 w-[21rem] bg-[#fff4e6] px-3.5 py-3 text-[#351d2d]`}
        >
            <p className="mb-2 flex flex-wrap items-baseline gap-x-3 text-lg leading-snug font-semibold">
                <span>{title}</span>
            </p>
            {children}
            <p className="mt-2 text-base leading-tight">{how}</p>
        </section>
    );
}

/** What is on the three sheets, in their colours. */
function Sheets({ run }: { run: BossRun }) {
    const text = useText();
    const { turn, sheets } = run;
    if (!turn) return null;
    return (
        <Panel
            title={`${text(words.needs)}: ${text(turn.needs)}`}
            how={text(words.jump)}
        >
            <div className="grid gap-2">
                {sheets.map(({ name, text: sentence, since }) => (
                    <p
                        key={name}
                        className={`flex items-center gap-2.5 rounded-md border-2 border-[#351d2d] bg-white p-2 ${since === undefined ? '' : 'opacity-35'}`}
                    >
                        <span
                            className="grid size-9 shrink-0 place-items-center rounded-md border-2 border-[#351d2d] text-xl font-bold text-white"
                            style={{ background: COLORS[name] }}
                        >
                            {name}
                        </span>
                        <span lang="en" className="text-lg leading-tight">
                            {sentence}
                        </span>
                    </p>
                ))}
            </div>
        </Panel>
    );
}

function Gap({ run }: { run: BossRun }) {
    const text = useText();
    const { gap, left, carried, thrown } = run;
    if (!gap) return null;
    const [before, after] = gap.text.split('___');
    const word = carried?.word ?? thrown?.word;
    return (
        <Panel
            title={`${text(words.missing)}: ${gap.vi}`}
            how={text(carried ? words.throw : words.fetch)}
        >
            <div className="grid justify-items-start gap-2.5">
                <p lang="en" className="text-2xl leading-snug">
                    {before}
                    <span
                        className={`mx-1 inline-block min-w-24 border-b-4 border-dotted border-[#ba4374] px-1 text-center ${word ? 'rounded-md bg-[#f2a3c0]' : ''}`}
                    >
                        {word}
                    </span>
                    {after}
                </p>
                {left && (
                    <p
                        className={`shrink-0 rounded-md border-2 border-[#351d2d] px-2 py-1 text-xl font-bold ${left.left < 6 ? 'bg-[#e0312f] text-white' : 'bg-[#fbd452]'}`}
                    >
                        {Math.ceil(left.left)}{' '}
                        <span className="text-base">{text(words.seconds)}</span>
                    </p>
                )}
            </div>
        </Panel>
    );
}

function Chasing({ run }: { run: BossRun }) {
    const text = useText();
    const { chase } = run;
    if (!chase) return null;
    return (
        <section
            data-written
            className={`${plate} journey-pop absolute top-24 left-6 z-10 w-80 bg-[#fff4e6] p-3.5 text-[#351d2d]`}
        >
            <p className="text-lg leading-snug font-semibold">
                {text(words.ask)}: {REQUEST_VI}
            </p>
            <p
                lang="en"
                className="my-2.5 flex flex-wrap items-center gap-1.5 text-lg"
            >
                {Array.from({ length: 5 }, (_, i) => (
                    <span
                        key={i}
                        className={`min-w-12 rounded-md border-2 px-1.5 py-0.5 text-center ${chase.taken[i] ? 'journey-pop border-[#351d2d] bg-[#f2a3c0]' : 'border-dashed border-[#351d2d]/50'}`}
                    >
                        {chase.taken[i] ?? i + 1}
                    </span>
                ))}
            </p>
            <p className="text-base leading-tight">{text(words.chase)}</p>
        </section>
    );
}

/** The letter, sentence under sentence. */
function Letter({
    lines,
    blank = 0,
    small = false,
}: {
    lines: readonly Line[];
    blank?: number;
    small?: boolean;
}) {
    const vi = useLocale() !== 'en';
    return (
        <div
            className={`rounded-md border-2 border-[#351d2d] bg-[#fffdf6] leading-snug text-[#351d2d] ${small ? 'p-3' : 'p-4'}`}
        >
            {lines.map(({ en, vi: meaning }) => (
                <p key={en} className={small ? 'mb-1' : 'mb-1.5'}>
                    <span
                        lang="en"
                        className={`block ${small ? 'text-[17px]' : 'text-lg'}`}
                    >
                        {en}
                    </span>
                    {vi && (
                        <span className="block text-base leading-tight opacity-75">
                            {meaning}
                        </span>
                    )}
                </p>
            ))}
            {Array.from({ length: blank }, (_, i) => (
                <p
                    key={i}
                    className="mb-2 h-7 border-b-2 border-dotted border-[#351d2d]/50"
                />
            ))}
            {!blank && <p className="text-lg">{SIGNED.en}</p>}
        </div>
    );
}

function Paper({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section
            data-written
            className={`${plate} journey-pop absolute top-24 left-6 z-10 w-[25rem] bg-[#fbd452] p-3 text-[#351d2d]`}
        >
            <h2 className="mb-2 text-lg">{title}</h2>
            {children}
        </section>
    );
}

export function Hud({ game, covered, off }: HudProps<BossRun>) {
    const { run, street } = game;
    useTurn(street);
    const text = useText();
    if (off) return null;
    const lines = letterOf(run.tale.game.said);
    const { post } = run;
    return (
        <>
            {!covered && (
                <>
                    {run.shield && <Erasers run={run} />}
                    <Sheets run={run} />
                    <Gap run={run} />
                    <Chasing run={run} />
                    {run.letter && (
                        <Paper title={text(words.letter)}>
                            <Letter lines={lines} blank={7 - lines.length} />
                        </Paper>
                    )}
                    {post === 'read' && (
                        <Paper title={text(words.factory)}>
                            <div className="rounded-md border-2 border-[#351d2d] bg-[#fffdf6] p-4">
                                <p lang="en" className="text-xl leading-snug">
                                    {said.answer.en}
                                </p>
                                <p className="mt-2 text-base">
                                    {text(said.answer)}
                                </p>
                            </div>
                        </Paper>
                    )}
                    {post === 'ticket' && (
                        <figure
                            data-written
                            className={`${plate} journey-pop absolute top-28 left-6 z-10 w-72 bg-[#fff4e6] p-3 text-[#351d2d]`}
                        >
                            <Ticket />
                            <figcaption className="mt-2 text-base font-semibold">
                                {text(words.ticket)}
                            </figcaption>
                        </figure>
                    )}
                </>
            )}
            <Tasks game={game} covered={covered} />
        </>
    );
}

/** The ticket, and what somebody drew on its back. */
const Ticket = ({ small = false }: { small?: boolean }) => (
    <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
            src="/journey/item-ticket.webp"
            alt=""
            className={small ? 'w-20' : 'w-32'}
        />
        <svg
            viewBox="0 0 100 70"
            aria-hidden
            className={`${small ? 'w-18' : 'w-28'} rounded-md border-2 border-[#351d2d] bg-[#f7e3c6]`}
        >
            <g
                fill="none"
                stroke="#351d2d"
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
            >
                <path d="M26 28h12l20-14v42L38 42H26Z" fill="#f2a3c0" />
                <path d="M32 43v14h7V43" fill="#f2a3c0" />
                <path d="M67 27q6 8 0 16M75 20q12 15 0 30" />
            </g>
        </svg>
    </div>
);

export function Clues({ run }: { run: BossRun }) {
    const text = useText();
    const lines = letterOf(run.tale.game.said);
    return (
        <>
            {lines.length === 7 && (
                <div className="mb-5">
                    <h2 className="mb-3 text-2xl">{text(words.letter)}</h2>
                    <Letter lines={lines} small />
                </div>
            )}
            <Said run={run} tasks={ALL.filter(({ id }) => id[0] !== 'L')} />
        </>
    );
}
export function Ending({
    run,
    onAgain,
}: {
    run: BossRun;
    onAgain: () => void;
}) {
    const text = useText();
    return (
        <>
            <Paper title={text(words.letter)}>
                <Letter lines={letterOf(run.tale.game.said)} small />
            </Paper>
            <End run={run} tasks={ALL} outcome={outcome} onAgain={onAgain}>
                <Ticket small />
            </End>
        </>
    );
}
