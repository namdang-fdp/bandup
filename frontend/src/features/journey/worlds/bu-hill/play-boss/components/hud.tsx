import { useRef, useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { AskBar, Choices, Reason, useHud, useText } from '../../place/panels';
import { book, rules } from '../data/talk';
import type { BossRun } from '../engine/run';
import { isFight, LIDS, WAIT } from '../logic/game';

/** How often the lid still holds, and the time for an answer. */
function Lids({ run }: { run: BossRun }) {
    const say = useText();
    const { lids } = run.game;
    const bar = useRef<HTMLSpanElement>(null);
    const line = useRef<HTMLDivElement>(null);
    useFrames(() => {
        const { limit } = run;
        if (line.current)
            line.current.style.display = limit === undefined ? 'none' : 'block';
        if (bar.current && limit !== undefined)
            bar.current.style.transform = `scaleX(${Math.max(0, limit / WAIT)})`;
    });
    return (
        <div
            data-written
            className={`${plate} pointer-events-none absolute top-20 left-4 z-10 w-56 bg-[#fff4e6] px-3 py-2 text-base leading-snug text-[#351d2d]`}
        >
            <p>{say({ en: 'The lid holds', vi: 'Vung nồi còn đỡ được' })}</p>
            <span
                role="img"
                aria-label={say({
                    en: `${lids} of ${LIDS} times`,
                    vi: `${lids} trong ${LIDS} lần`,
                })}
                className="mt-1 flex gap-2"
            >
                {Array.from({ length: LIDS }, (_, i) => (
                    <svg
                        key={`${i} ${i < lids}`}
                        viewBox="0 0 48 34"
                        width={50}
                        height={35}
                        aria-hidden
                        className={i < lids ? '' : 'journey-pop opacity-35'}
                    >
                        <path
                            d="M3 27C5 12 15 8 24 8S43 12 45 27Z"
                            fill={i < lids ? '#c9cbd8' : '#fff4e6'}
                            stroke="#351d2d"
                            strokeWidth={2.6}
                            strokeLinejoin="round"
                            strokeDasharray={i < lids ? undefined : '5 4'}
                        />
                        <circle
                            cx={24}
                            cy={6}
                            r={4}
                            fill={i < lids ? '#d9433f' : '#fff4e6'}
                            stroke="#351d2d"
                            strokeWidth={2.4}
                        />
                        <path
                            d="M1 28H47"
                            stroke="#351d2d"
                            strokeWidth={3.4}
                            strokeLinecap="round"
                        />
                    </svg>
                ))}
            </span>
            <div ref={line} className="mt-2">
                <p className="text-base font-semibold">
                    {say({ en: 'Time to answer', vi: 'Thời gian đáp' })}
                </p>
                <span className="block h-3 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                    <span
                        ref={bar}
                        className="block h-full origin-left bg-[#ba4374]"
                    />
                </span>
            </div>
        </div>
    );
}

/** All that is left in the book of Kiki. */
function Book() {
    const say = useText();
    return (
        <section
            data-written
            aria-label={say({ en: "Kiki's book", vi: 'Sách của Kiki' })}
            className={`${plate} animate-enter pointer-events-none absolute top-20 right-4 z-10 w-72 rotate-1 bg-[#fffaf0] px-4 py-3 leading-snug text-[#351d2d]`}
        >
            <h2 className="mb-1.5 text-lg text-[#ba4374]">
                {say({
                    en: "Kiki's book: three sentences",
                    vi: 'Sách của Kiki: còn ba câu',
                })}
            </h2>
            <ol className="grid gap-2">
                {book.map(({ en, vi }, i) => (
                    <li
                        key={en}
                        className="border-t-2 border-dashed border-[#351d2d]/25 pt-1.5"
                    >
                        <span lang="en" className="block text-lg">
                            {i + 1}. {en}
                        </span>
                        <span
                            lang="vi"
                            className="block text-base font-medium opacity-80"
                        >
                            {vi}
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
}

/** What the round wants. It begins when you are ready. */
function Rules({ run, onGo }: { run: BossRun; onGo: () => void }) {
    const say = useText();
    const { stage, lost } = run.game;
    if (!isFight(stage)) return null;
    const { title, steps } = rules[stage];
    return (
        <div className="absolute inset-0 z-30 grid place-items-center p-6">
            <section
                role="dialog"
                aria-label={say(title)}
                data-written
                className={`${plate} animate-enter grid w-full max-w-xl gap-4 bg-[#fff4e6] p-7 text-[#351d2d]`}
            >
                <h2 className="text-3xl">{say(title)}</h2>
                <ol className="grid gap-3 text-lg leading-snug font-semibold">
                    {steps.map((step, i) => (
                        <li key={step.en} className="flex gap-3">
                            <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                {i + 1}
                            </span>
                            {say(step)}
                        </li>
                    ))}
                </ol>
                {lost > 0 && (
                    <p className="text-base font-medium">
                        {say({
                            en: 'The lid is mended. The seeds fall more slowly now.',
                            vi: 'Vung nồi lành lại rồi. Lần này hạt dưa rơi chậm hơn.',
                        })}
                    </p>
                )}
                <button
                    type="button"
                    autoFocus
                    onClick={onGo}
                    className={`${button} justify-self-center bg-[#ba4374] px-8 text-xl text-white`}
                >
                    {say({ en: 'Ready', vi: 'Sẵn sàng' })}
                </button>
            </section>
        </div>
    );
}

/** What a neighbour shouted stays where you can read it. */
function Call({ run }: { run: BossRun }) {
    const say = useText();
    const { roof } = run;
    if (!roof) return null;
    const names = {
        minh: 'Minh',
        linh: 'Linh',
        sau: say({ en: 'Mrs. Sau', vi: 'Bà Sáu' }),
    } as Record<string, string>;
    return (
        <p
            data-written
            key={roof.id}
            className={`${plate} animate-enter pointer-events-none absolute top-20 left-1/2 z-10 -translate-x-1/2 bg-white px-5 py-2 text-2xl leading-snug whitespace-nowrap text-[#351d2d]`}
        >
            <span className="mr-2 rounded-md bg-[#fbd452] px-1.5 py-0.5 text-base">
                {names[roof.call.who]}
            </span>
            <span lang="en">{roof.call.en}</span>
        </p>
    );
}

/** From the bottom of the box. The back is turned to you when Bu sees it. */
export function Ticket({ back, small }: { back: boolean; small?: boolean }) {
    const say = useText();
    return (
        <figure
            data-written={small ? undefined : true}
            className={
                small
                    ? 'w-28 shrink-0 rotate-6'
                    : 'journey-pop absolute top-22 right-[8%] z-10 w-72'
            }
        >
            <div
                className={`relative transition-transform duration-700 transform-3d ${back ? 'rotate-y-180' : ''}`}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src="/journey/item-ticket.webp"
                    alt={say({
                        en: 'A piece of a train ticket',
                        vi: 'Một mảnh vé tàu',
                    })}
                    className="w-full backface-hidden"
                />
                <div className="absolute inset-0 rotate-y-180 backface-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/journey/item-ticket.webp"
                        alt=""
                        className="w-full -scale-x-100 brightness-110 contrast-50 sepia-[0.25]"
                    />
                    <svg
                        viewBox="0 0 100 70"
                        role="img"
                        aria-label={say({
                            en: 'A clock without hands',
                            vi: 'Đồng hồ không có kim',
                        })}
                        className="absolute inset-0 size-full"
                    >
                        <circle
                            cx={50}
                            cy={36}
                            r={21}
                            fill="#fffaf0"
                            stroke="#351d2d"
                            strokeWidth={2.4}
                        />
                        {Array.from({ length: 12 }, (_, i) => (
                            <path
                                key={i}
                                d={i % 3 ? 'M50 18.5V21' : 'M50 18.5V23.5'}
                                transform={`rotate(${i * 30} 50 36)`}
                                stroke="#351d2d"
                                strokeWidth={i % 3 ? 1.6 : 2.6}
                                strokeLinecap="round"
                            />
                        ))}
                        <circle cx={50} cy={36} r={1.6} fill="#351d2d" />
                    </svg>
                </div>
            </div>
        </figure>
    );
}

export function Hud({ game, covered, off }: HudProps<BossRun>) {
    const { street, run, sound } = game;
    useHud(street);
    // What is open changes with the time too, without an event.
    const [, again] = useState('');
    useFrames(() =>
        again(`${run.phase} ${run.pick?.key} ${run.shows} ${run.curtain}`),
    );
    const say = useText();
    const shows = run.shows === 'ticket' || run.shows === 'clock';
    if (off) return null;
    const { pick, phase } = run;
    const { stage } = run.game;
    const fights =
        isFight(stage) && ['look', 'ask', 'talk', 'rain'].includes(phase);
    return (
        <>
            {run.curtain && (
                <div
                    data-written
                    className="absolute inset-0 z-20 grid place-content-center bg-[#351d4d] text-center text-4xl text-white"
                >
                    <p className="animate-enter">
                        {say({
                            en: 'A little later, at the big table',
                            vi: 'Một lát sau, bên bàn ăn',
                        })}
                    </p>
                </div>
            )}
            {fights && !covered && <Lids run={run} />}
            {stage === 'r2' && fights && !covered && <Book />}
            {phase === 'rules' && !covered && (
                <Rules
                    run={run}
                    onGo={() => {
                        sound.effect('tap');
                        run.begin();
                    }}
                />
            )}
            {!covered && <Call run={run} />}
            {shows && !covered && !run.done && (
                <Ticket back={run.shows === 'clock'} />
            )}
            {pick && (
                <Choices
                    key={pick.key}
                    title={pick.title}
                    why={pick.why}
                    question={pick.question}
                    options={pick.options}
                    covered={covered}
                    onPick={run.choose}
                />
            )}
            <AskBar game={game as never} covered={covered} />
            {!covered && !run.curtain && (
                <Reason
                    note={run.notes.now}
                    high={!!run.asker.now}
                    higher={!!pick}
                />
            )}
        </>
    );
}
