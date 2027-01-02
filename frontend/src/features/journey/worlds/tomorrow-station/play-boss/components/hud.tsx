import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../../street/chapter';
import { Key } from '../../../../street/components/key';
import { Pin } from '../../../../street/components/pin';
import { useFrames } from '../../../../street/hooks/use-frames';
import { useMeanings } from '../../../../street/hooks/use-meanings';
import { digitOf, useKeys, useWatch, useWords } from '../../kit/hooks';
import { Choice, Countdown, keepFocus, Why } from '../../kit/panels';
import { text } from '../../kit/words';
import { SHEETS } from '../data/map';
import { facts, fair, report, slots } from '../data/talk';
import { cardOf, END, STAND, type TowerRun } from '../engine/run';
import { PIECES, SHIELDS } from '../logic/game';
import { Practice } from './practice';
import { Ticket } from './ticket';

const words = {
    asks: text('The loudspeaker asks', 'Loa hỏi'),
    gap: text('Which word fits?', 'Từ nào hợp?'),
    fair: text('The report must answer this', 'Bản tin phải trả lời câu này'),
    round: text('Round', 'Hiệp'),
    start: text('Start', 'Vào hiệp'),
    left: text('Left', 'Còn'),
    shields: text('Shields', 'Khiên'),
    report: text('The report', 'Bản tin'),
    later: text('Later', 'Để sau'),
    ticket: text(
        'Turn the pieces over and put them together: press a number',
        'Lật mặt sau lên rồi ghép lại: bấm số của từng mảnh',
    ),
    whole: text(
        'A station, and somebody who waits under the roof.',
        'Một nhà ga, và có ai đó đứng đợi dưới mái hiên.',
    ),
};
type Props = { game: Game<TowerRun>; covered: boolean };

/** What a round is about. It waits for you. */
function Card({ game, covered }: Props) {
    const { run } = game;
    const say = useWords();
    useKeys((code) => {
        if (code === 'Enter') run.begin();
    }, covered);
    const { round } = run.game;
    const { title, how } = cardOf(round);
    if (covered) return null;
    return (
        <section
            data-written
            data-round={round}
            className={`${plate} animate-enter absolute top-1/2 right-16 z-20 flex w-184 -translate-y-1/2 items-center gap-6 bg-[#fff4e6] px-6 py-5 text-[#351d2d]`}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src="/journey/tomorrow-station/scribble-smirk.webp"
                alt=""
                className="h-60 shrink-0"
            />
            <div className="grid gap-3">
                <h2 className="text-3xl leading-tight">
                    <span className="block text-xl text-[#ba4374]">
                        {say(words.round)} {round}
                    </span>
                    {say(title)}
                </h2>
                <p className="text-lg leading-snug font-medium">{say(how)}</p>
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={run.begin}
                    className={`${button} flex items-center gap-2 justify-self-start bg-[#ba4374] text-xl text-white`}
                >
                    <Key>↵</Key> {say(words.start)}
                </button>
            </div>
        </section>
    );
}

/** What you have to answer, at the top, large. */
function Question({ title, en }: { title: string; en: string }) {
    return (
        <section
            data-written
            className={`${plate} absolute top-22 left-1/2 z-10 w-148 -translate-x-1/2 bg-[#fff4e6] px-4 py-2.5 text-center leading-snug text-[#351d2d]`}
        >
            <h3 className="text-base text-[#ba4374]">{title}</h3>
            <p lang="en" className="text-2xl">
                {en}
            </p>
        </section>
    );
}

/** How long you have stood on a sheet already. */
function Standing({ game, i }: { game: Game<TowerRun>; i: number }) {
    const { run, street } = game;
    const [part, setPart] = useState(0);
    useFrames(() => {
        const now = run.on?.i === i ? run.on.time / STAND : 0;
        const next = Math.ceil(now * 20) / 20;
        if (next !== part) setPart(next);
    });
    return (
        <Pin
            street={street}
            at={() =>
                !!run.asks &&
                !run.game.tried.includes(i) && {
                    x: SHEETS[i].x,
                    y: 0.1,
                    z: SHEETS[i].z - 0.9,
                }
            }
        >
            <span
                className={`${plate} relative grid size-12 place-items-center overflow-hidden rounded-full bg-[#fbd452] text-2xl`}
            >
                <span
                    className="absolute inset-x-0 bottom-0 bg-[#4fd08a]"
                    style={{ height: `${part * 100}%` }}
                />
                <span className="relative">{i + 1}</span>
            </span>
        </Pin>
    );
}
function Answers({ game, covered }: Props) {
    const { run } = game;
    const say = useWords();
    const { asks: now, speaks } = run;
    if (!now) return null;
    const { tried } = run.game;
    return (
        <>
            {[0, 1].map((i) => (
                <Standing key={i} game={game} i={i} />
            ))}
            {!covered && !speaks && (
                <Question title={say(words.asks)} en={now.ask.en} />
            )}
            {!covered && (
                <ol className="absolute inset-x-4 bottom-5 z-10 grid grid-cols-2 gap-6">
                    {now.sheets.map(({ en }, i) => (
                        <li
                            key={en}
                            data-written
                            data-sheet={i}
                            className={`${plate} flex items-center gap-3 bg-white px-4 py-3 text-xl leading-snug text-[#351d2d] ${tried.includes(i) ? 'line-through opacity-50' : ''}`}
                        >
                            <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452]">
                                {i + 1}
                            </span>
                            <span lang="en">{en}</span>
                        </li>
                    ))}
                </ol>
            )}
        </>
    );
}

/** A word lies on each slab. */
function Bridge({ game, covered }: Props) {
    const { run, street } = game;
    const say = useWords();
    const { step2 } = run;
    if (!step2) return null;
    return (
        <>
            {!covered && <Question title={say(words.gap)} en={step2.gap} />}
            {step2.words.map(({ word }, i) => (
                <Pin
                    key={word}
                    street={street}
                    at={() => {
                        const slab = run.options()[i];
                        return (
                            !!slab?.there && {
                                ...slab.at,
                                y: 0.1,
                                z: slab.at.z - 0.9,
                            }
                        );
                    }}
                >
                    <span
                        lang="en"
                        data-slab={word}
                        className={`${plate} block bg-[#fbd452] px-3 py-1.5 text-xl whitespace-nowrap`}
                    >
                        {word}
                    </span>
                </Pin>
            ))}
        </>
    );
}

function Papers({ game, covered }: Props) {
    const { run, street } = game;
    const say = useWords();
    if (!run.catching) return null;
    const { got, gone } = run.game;
    return (
        <>
            {facts.map((_, i) => (
                <Pin
                    key={i}
                    street={street}
                    at={() =>
                        !run.game.got.includes(i) &&
                        !run.game.gone.includes(i) &&
                        run.paperAt(i)
                    }
                >
                    <span
                        className={`${plate} grid size-9 place-items-center rounded-full bg-[#fbd452] text-xl`}
                    >
                        {i + 1}
                    </span>
                </Pin>
            ))}
            {!covered && !run.speaks && (
                <Question title={say(words.fair)} en={fair.en} />
            )}
            {!covered && (
                <ol className="absolute inset-x-4 bottom-4 z-10 grid grid-cols-3 gap-2.5">
                    {facts.map(({ en }, i) => (
                        <li
                            key={en}
                            data-written
                            data-fact={i}
                            className={`${plate} flex items-center gap-2.5 px-3 py-2 text-lg leading-snug text-[#351d2d] ${got.includes(i) ? 'bg-[#bff0c8]' : 'bg-white'} ${gone.includes(i) ? 'line-through opacity-50' : ''}`}
                        >
                            <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452]">
                                {i + 1}
                            </span>
                            <span lang="en">{en}</span>
                        </li>
                    ))}
                </ol>
            )}
        </>
    );
}

/** The lines that hang on the mast. The one that is read aloud is lit. */
function Report({ run }: { run: TowerRun }) {
    const say = useWords();
    const both = useMeanings();
    const { round, turn } = run.game;
    const lines = round === 5 ? report : report.slice(0, turn);
    const { reading } = run;
    return (
        <section
            data-written
            data-report={lines.length}
            className={`${plate} absolute top-22 right-4 z-10 grid w-100 gap-2 bg-[#fff4e6] px-4 py-3 leading-snug text-[#351d2d]`}
        >
            <h3 className="text-base text-[#ba4374]">
                {say(words.report)} · {lines.length}/{slots.length}
            </h3>
            {lines.map(({ en, vi }, i) => (
                <p
                    key={en}
                    className={`rounded-md px-2 py-0.5 text-base ${reading === i ? 'bg-[#fbd452]' : reading >= 0 && i > reading ? 'opacity-50' : ''}`}
                >
                    <span lang="en">{en}</span>
                    {both && reading === i && (
                        <span lang="vi" className="block font-medium">
                            {vi}
                        </span>
                    )}
                </p>
            ))}
        </section>
    );
}
function Build({ game, covered }: Props) {
    const { run, sound } = game;
    const say = useWords();
    const { turn, tried } = run.game;
    const slot = slots[turn];
    useKeys((code) => {
        if (code === 'Backspace') run.leave();
    }, covered);
    if (!slot) return null;
    return (
        <Choice
            key={turn}
            wide
            covered={covered}
            tried={tried.map(String)}
            title={
                <span className="flex items-baseline gap-4">
                    <span lang="en">{fair.en}</span>
                    <span className="text-base text-[#ba4374]">
                        {turn + 1}/{slots.length} · {say(slot.name)}
                    </span>
                    <button
                        type="button"
                        onMouseDown={keepFocus}
                        onClick={run.leave}
                        className="ml-auto flex items-center gap-2 text-base underline"
                    >
                        <Key>⌫</Key> {say(words.later)}
                    </button>
                </span>
            }
            options={slot.strips.map(({ en }, i) => ({
                id: `${i}`,
                label: <span lang="en">{en}</span>,
            }))}
            onPick={(id) => {
                sound.effect('tap');
                run.paste(Number(id));
            }}
        />
    );
}

/** In the order in which they lie on the table. */
const TABLE = [5, 2, 7, 0, 4, 1, 6, 3];
function Pieces({ game, covered }: Props) {
    const { run } = game;
    const say = useWords();
    const [laid, setLaid] = useState<number[]>([]);
    const put = (i: number) => {
        if (laid.includes(i)) return;
        setLaid([...laid, i]);
        run.put();
    };
    useKeys((code) => {
        const index = digitOf(code);
        if (index !== undefined && index < PIECES) put(TABLE[index]);
    }, covered);
    const whole = laid.length === PIECES;
    if (covered) return null;
    return (
        <section
            data-written
            data-ticket={laid.length}
            className={`${plate} animate-enter absolute top-24 right-4 z-20 grid w-184 gap-3 bg-[#fff4e6] px-6 py-5 text-[#351d2d]`}
        >
            <h3 className="text-center text-xl leading-snug">
                {say(whole ? words.whole : words.ticket)}
            </h3>
            <Ticket n={laid} className="mx-auto w-full max-w-160" />
            <ul
                className={`grid grid-cols-8 gap-2 ${whole ? 'invisible' : ''}`}
            >
                {TABLE.map((piece, i) => (
                    <li key={piece}>
                        <button
                            type="button"
                            data-piece={piece}
                            disabled={laid.includes(piece)}
                            onMouseDown={keepFocus}
                            onClick={() => put(piece)}
                            className="grid w-full justify-items-center gap-1 disabled:opacity-20"
                        >
                            <Ticket only={piece} className="w-full" />
                            <Key>{i + 1}</Key>
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** What protects you: pieces of a cardboard box. */
function Shields({ n }: { n: number }) {
    const say = useWords();
    return (
        <div
            data-written
            data-shields={n}
            className={`${plate} absolute top-36 right-4 z-10 flex items-center gap-2 bg-[#fff4e6] px-3 py-2 text-base text-[#351d2d]`}
        >
            {say(words.shields)}
            {Array.from({ length: SHIELDS }, (_, i) => (
                <span
                    key={i}
                    className={`h-8 w-6 rounded-sm border-2 border-[#351d2d] ${i < n ? 'bg-[#c99a62]' : 'border-dashed opacity-40'}`}
                />
            ))}
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<TowerRun>) {
    const { run } = game;
    const { round, turn, tried, got, gone, shields, drill, end } = run.game;
    useWatch(() => [
        run.phase,
        run.reason,
        run.sorting,
        run.reading,
        run.pieces,
        run.game.round,
        run.game.turn,
        run.game.tried.length,
        run.game.got.length,
        run.game.gone.length,
        run.game.shields,
        run.game.drill,
        run.game.end,
    ]);
    if (off) return null;
    void [turn, tried, got, gone];
    const { phase } = run;
    const props = { game, covered };
    return (
        <>
            {!covered && phase !== 'drill' && phase !== 'lost' && (
                <Why reason={run.reason} />
            )}
            {round <= 3 && phase !== 'drill' && <Shields n={shields} />}
            {round <= 3 && (
                <Countdown label={words.left} left={() => run.left} red={5} />
            )}
            {phase === 'card' && <Card {...props} />}
            <Answers {...props} />
            <Bridge {...props} />
            <Papers {...props} />
            {phase === 'drill' && <Practice key={drill} {...props} />}
            {run.sorting && <Build {...props} />}
            {!covered &&
                ((round === 4 && turn > 0) ||
                    (round === 5 && end === END.read)) && <Report run={run} />}
            {phase === 'end' && end === END.ticket && <Pieces {...props} />}
        </>
    );
}
