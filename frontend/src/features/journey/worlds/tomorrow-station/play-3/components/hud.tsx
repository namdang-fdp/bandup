import { Award, FastForward, Glasses, Rewind, Shirt } from 'lucide-react';
import { useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../../street/chapter';
import { Key } from '../../../../street/components/key';
import { Pin } from '../../../../street/components/pin';
import { WordBar } from '../../../../street/components/word-bar';
import { useHeld, useKeys, useWatch, useWords } from '../../kit/hooks';
import { Choice, keepFocus, Why } from '../../kit/panels';
import { text, toQuestion } from '../../kit/words';
import { ASKS, puzzles, questions, things, type AskId } from '../data/talk';
import { FIRST, type MorningRun } from '../engine/run';
import { clockOf, HOUR } from '../logic/morning';

const words = {
    tomorrow: text('Tomorrow', 'Sáng mai'),
    back: text('10 minutes back', 'Lùi 10 phút'),
    fast: text('Hold: time runs', 'Giữ: giờ chạy nhanh'),
    which: text(
        'Which answer fits the question?',
        'Câu nào trả lời đúng câu hỏi của chú Ba?',
    ),
};
const ICONS = { khang: Shirt, ngan: Award, ba: Glasses } satisfies Record<
    AskId,
    unknown
>;

/** The time of tomorrow, and what you have got. */
function Clock({ run }: { run: MorningRun }) {
    const say = useWords();
    useWatch(() => [Math.floor(run.game.clock), run.game.got.length, run.fast]);
    const { clock, got } = run.game;
    const late = clock >= 50;
    return (
        <section
            data-written
            className={`${plate} absolute top-20 right-4 z-10 grid w-72 gap-2 bg-[#fff4e6] px-4 py-3 text-[#351d2d]`}
        >
            <p className="flex items-baseline justify-between">
                <span className="text-base">{say(words.tomorrow)}</span>
                <output
                    className={`text-4xl tabular-nums ${late ? 'text-[#b3261e]' : ''}`}
                >
                    {clockOf(clock)}
                </output>
            </p>
            <div aria-hidden className="grid gap-1">
                <div className="relative h-3 rounded-full border-2 border-[#351d2d] bg-white">
                    <div
                        className="absolute inset-y-0 left-0 rounded-full bg-[#fbd452]"
                        style={{ width: `${(clock / HOUR) * 100}%` }}
                    />
                </div>
                <p className="flex justify-between text-base tabular-nums">
                    {[0, 15, 30, 45, 60].map((at) => (
                        <span key={at}>{clockOf(at)}</span>
                    ))}
                </p>
            </div>
            <ul className="grid gap-1">
                {ASKS.map((id) => {
                    const Icon = ICONS[id];
                    const mine = got.includes(id);
                    return (
                        <li
                            key={id}
                            className={`flex items-center gap-2 text-base ${mine ? 'text-[#1f6b45]' : 'opacity-60'}`}
                        >
                            <Icon aria-hidden className="size-5" />
                            {say(things[id])}
                            {mine && ' ✓'}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export function Hud({ game, covered, off }: HudProps<MorningRun>) {
    const { run, street, sound } = game;
    const say = useWords();
    const [picks, setPicks] = useState(0);
    useWatch(() => [
        run.game.stage,
        run.asking,
        run.ready,
        run.reason,
        run.question,
        run.open,
        run.ride === undefined,
        run.end,
        run.fast,
        run.game.missed[run.question ?? 'job'],
    ]);
    useKeys((code) => {
        if (code === 'KeyQ') run.back();
    }, covered || off);
    useHeld('KeyR', run.hurry, covered || off);
    if (off) return null;
    const { asking, ready, reason, question, open } = run;
    const puzzle = asking && puzzles[asking];
    const morning = run.game.stage === 'morning' && run.ride === undefined;
    const asks = question && questions[question];
    return (
        <>
            {!covered && !run.end && <Why reason={reason} />}
            {morning && <Clock run={run} />}
            {morning && !covered && (
                <div className="absolute bottom-5 left-20 z-10 flex gap-3">
                    <button
                        type="button"
                        onMouseDown={keepFocus}
                        onClick={run.back}
                        className={`${button} flex items-center gap-2 bg-[#fff4e6] text-lg text-[#351d2d]`}
                    >
                        <Key>Q</Key>
                        <Rewind aria-hidden className="size-6" />
                        {say(words.back)}
                    </button>
                    <button
                        type="button"
                        aria-pressed={run.fast}
                        onMouseDown={keepFocus}
                        onPointerDown={() => run.hurry(true)}
                        onPointerUp={() => run.hurry(false)}
                        onPointerLeave={() => run.hurry(false)}
                        className={`${button} flex items-center gap-2 text-lg text-[#351d2d] ${run.fast ? 'bg-[#fbd452]' : 'bg-[#fff4e6]'}`}
                    >
                        <Key>R</Key>
                        <FastForward aria-hidden className="size-6" />
                        {say(words.fast)}
                    </button>
                </div>
            )}
            {puzzle && ready && (
                <WordBar
                    key={`${puzzle.id} ${picks}`}
                    question={toQuestion(puzzle)}
                    covered={covered}
                    onPick={() => sound.effect('tap')}
                    onAsk={(pieces) => {
                        run.answer(pieces);
                        setPicks(picks + 1);
                    }}
                />
            )}
            {open && asks && question && (
                <>
                    {!covered &&
                        [0, 1].map((i) => (
                            <Pin
                                key={i}
                                street={street}
                                at={() => ({
                                    x: run.people.thu.x - 0.35 + i * 0.7,
                                    y: 1.95,
                                    z: run.people.thu.z,
                                })}
                            >
                                <span
                                    className={`${plate} grid size-11 place-items-center rounded-full bg-white text-2xl ${i ? 'rotate-6' : '-rotate-6'}`}
                                >
                                    {i + 1}
                                </span>
                            </Pin>
                        ))}
                    <Choice
                        title={say(words.which)}
                        covered={covered}
                        options={(['right', 'wrong'] as const)
                            .toSorted((a) => (a === FIRST[question] ? -1 : 1))
                            .map((kind) => ({
                                id: kind,
                                label: (
                                    <span lang="en" className="text-xl">
                                        {asks[kind].en}
                                    </span>
                                ),
                            }))}
                        onPick={(kind) => {
                            sound.effect('tap');
                            run.choose(kind as 'right' | 'wrong');
                        }}
                    >
                        <p
                            lang="en"
                            className="rounded-md bg-white px-4 py-3 text-2xl leading-snug"
                        >
                            {asks.ask.en}
                        </p>
                    </Choice>
                </>
            )}
        </>
    );
}
