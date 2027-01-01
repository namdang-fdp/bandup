import { Check, X } from 'lucide-react';
import { useRef } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../street/chapter';
import { useFrames } from '../../../street/hooks/use-frames';
import { useMeanings } from '../../../street/hooks/use-meanings';
import {
    Choose,
    Face,
    Reason,
    Said,
    usePress,
    useRun,
    useText,
} from '../kit/hud';
import type { HillRun } from './run';
import { talk, ways, WAYS } from './talk';

/** Who has said what about which way, and which ways are out. */
function Notes({ run }: { run: HillRun }) {
    const say = useText();
    const meanings = useMeanings();
    const { heard, out } = run.game;
    if (!heard.length) return null;
    return (
        <aside
            data-written
            className={`${plate} absolute top-20 left-4 z-10 w-80 bg-[#fff4e6] p-3 text-[#351d2d]`}
        >
            <h2 className="mb-2 text-base text-[#ba4374]">
                {say({
                    en: 'Did Pip go this way?',
                    vi: 'Pip có đi lối này không?',
                })}
            </h2>
            <ul className="grid gap-2">
                {WAYS.filter((id) => heard.includes(id)).map((id) => {
                    const gone = out.includes(id);
                    return (
                        <li
                            key={id}
                            className={`flex gap-2 rounded-md px-2 py-1.5 text-[17px] leading-tight ${gone ? 'bg-[#e6d3df]' : 'bg-white/80'}`}
                        >
                            {gone && (
                                <X
                                    aria-hidden
                                    strokeWidth={3}
                                    className="mt-0.5 size-4 shrink-0 text-[#ba4374]"
                                />
                            )}
                            <span>
                                <span lang="en">{ways[id].line.en}</span>
                                {gone && meanings && (
                                    <span
                                        lang="vi"
                                        className="mt-0.5 block text-base font-medium"
                                    >
                                        {ways[id].line.vi}
                                    </span>
                                )}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </aside>
    );
}

/** The sentence and the place, side by side. */
function Look({ run, hides }: { run: HillRun; hides: boolean }) {
    const say = useText();
    const id = run.looking;
    usePress(['Digit1', 'Digit2', 'Numpad1', 'Numpad2'], (code) => {
        if (!hides && id) run.judge(Number(code.at(-1)) - 1);
    });
    if (!id || hides) return null;
    const { who, line, sight, options } = ways[id];
    return (
        <>
            <Face who={who} pose={who === 'duy' ? 'happy' : 'calm'} />
            <section
                data-written
                className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(52rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] p-4 text-[#351d2d]`}
            >
                <div className="mb-3 flex items-start justify-between gap-4">
                    <div className="grid gap-2">
                        <p lang="en" className="text-2xl leading-snug">
                            “{line.en}”
                        </p>
                        <p className="justify-self-start rounded-md bg-[#fbd452] px-2.5 py-1.5 text-lg leading-snug">
                            {say({
                                en: 'Here you see: ',
                                vi: 'Ở đây Bu thấy: ',
                            })}
                            {say(sight)}
                        </p>
                        <p className="text-base font-semibold">
                            {say({
                                en: 'So what happened?',
                                vi: 'Vậy chuyện thật là gì?',
                            })}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => run.leave()}
                        className={`${button} shrink-0 bg-[#e6d3df] text-base`}
                    >
                        {say({ en: 'Later', vi: 'Để sau' })}
                    </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    {options.map(({ en }, i) => (
                        <button
                            key={en}
                            type="button"
                            data-option={i}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => run.judge(i)}
                            className={`${button} flex items-center gap-3 bg-white py-3 text-left text-xl`}
                        >
                            <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                {i + 1}
                            </span>
                            <span lang="en">{en}</span>
                        </button>
                    ))}
                </div>
            </section>
        </>
    );
}

/** How long you may still think. */
function Silence({ run }: { run: HillRun }) {
    const say = useText();
    const bar = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        if (bar.current)
            bar.current.style.width = `${Math.max(0, 1 - run.silent) * 100}%`;
    });
    return (
        <div
            data-written
            className={`${plate} absolute top-20 left-4 z-10 w-64 bg-[#fff4e6] px-3 py-2 text-base text-[#351d2d]`}
        >
            {say({
                en: 'Before a plank fades',
                vi: 'Tới lúc một tấm ván mờ đi',
            })}
            <span className="mt-1.5 block h-3.5 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                <span ref={bar} className="block h-full bg-[#fbd452]" />
            </span>
            <span className="mt-2 flex items-center gap-1.5">
                {talk.map((_, i) => (
                    <span
                        key={i}
                        className={`grid h-6 w-11 place-items-center rounded-sm border-2 border-[#351d2d] ${i < run.game.talked ? 'bg-[#bff0c8]' : 'bg-white'}`}
                    >
                        {i < run.game.talked && (
                            <Check
                                aria-hidden
                                strokeWidth={3}
                                className="size-4"
                            />
                        )}
                    </span>
                ))}
            </span>
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<HillRun>) {
    const { run, street, sound } = game;
    useRun(street as never);
    const hides = covered || off;
    const { runs, rift, talked } = run.game;
    const now = talk[talked];
    return (
        <>
            {!runs && !run.looking && !hides && <Notes run={run} />}
            <Look run={run} hides={hides} />
            {rift && !run.last && !run.game.end && !hides && (
                <Silence run={run} />
            )}
            {run.asks && now && (
                <>
                    {!hides && (
                        <Face who="pip" pose={talked > 2 ? 'smirk' : 'sad'} />
                    )}
                    <Choose
                        key={talked}
                        aloud
                        title={{
                            en: `Pip: "${now.pip.en}" Which answer makes sense?`,
                            vi: `Pip hỏi: "${now.pip.en}" Câu nào có lý?`,
                        }}
                        options={now.options.map(({ en }) => ({ en }))}
                        hides={hides}
                        onPick={(i) => {
                            sound.effect('tap');
                            run.speak(i);
                            if (i === now.right)
                                game.built(
                                    now.options[i].en,
                                    run.game.missed[`talk ${talked + 1}`] ?? 0,
                                );
                        }}
                    />
                </>
            )}
            {!hides && <Reason note={run.hand.note} />}
        </>
    );
}

/** What three people know, and what you have told Pip. */
export function Clues({ run }: { run: HillRun }) {
    const { heard, talked } = run.game;
    return (
        <div className="grid gap-4">
            <Said lines={heard.map((id) => ways[id].line)} />
            <Said
                lines={talk
                    .slice(0, talked)
                    .map(({ options, right }) => options[right])}
            />
        </div>
    );
}
