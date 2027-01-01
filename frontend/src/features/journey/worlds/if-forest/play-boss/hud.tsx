import { Check, CornerDownLeft, Leaf, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../street/chapter';
import { useFrames } from '../../../street/hooks/use-frames';
import { useMeanings } from '../../../street/hooks/use-meanings';
import {
    Asking,
    Choose,
    Face,
    Reason,
    Said,
    usePress,
    useRun,
    useText,
} from '../kit/hud';
import { SHIELDS } from './game';
import { drills, type Drill } from './practice';
import type { TreeRun } from './run';
import {
    asksFor,
    dangers,
    heard,
    partOf,
    regret,
    rounds,
    said,
    TOPICS,
    topics,
    type Round,
} from './talk';

/** Three big leaves, and the four rounds. */
function Score({ run }: { run: TreeRun }) {
    const say = useText();
    const { shields, round } = run.game;
    const text = {
        en: `Shields: ${shields} of ${SHIELDS}`,
        vi: `Lá che của Bu: ${shields}/${SHIELDS}`,
    };
    return (
        <div
            data-written
            className={`${plate} absolute top-20 left-4 z-10 grid gap-2 bg-[#fff4e6] px-3 py-2 text-base text-[#351d2d]`}
        >
            <span className="flex items-center gap-2.5">
                {say({ en: 'Shields', vi: 'Lá che' })}
                <span role="img" aria-label={say(text)} className="flex gap-1">
                    {Array.from({ length: SHIELDS }, (_, i) => (
                        <Leaf
                            key={`${i} ${i < shields}`}
                            aria-hidden
                            strokeWidth={2.4}
                            className={`size-7 ${i < shields ? 'fill-[#5f9e6e]' : 'journey-pop fill-none opacity-35'}`}
                        />
                    ))}
                </span>
            </span>
            <span className="flex items-center gap-2.5">
                {say({ en: 'Round', vi: 'Hiệp' })}
                <span className="flex gap-1.5">
                    {([1, 2, 3, 4] as const).map((n) => (
                        <span
                            key={n}
                            className={`grid size-7 place-items-center rounded-full border-2 border-[#351d2d] text-sm ${n < round ? 'bg-[#bff0c8]' : n === round ? 'bg-[#fbd452]' : 'bg-white opacity-50'}`}
                        >
                            {n < round ? (
                                <Check
                                    aria-hidden
                                    strokeWidth={3}
                                    className="size-4"
                                />
                            ) : (
                                n
                            )}
                        </span>
                    ))}
                </span>
            </span>
        </div>
    );
}

/** What the next round wants. It begins when you are ready. */
function Card({ run }: { run: TreeRun }) {
    const say = useText();
    const { title, steps } = rounds[run.game.round];
    usePress(['Enter', 'KeyE', 'NumpadEnter'], () => run.ready());
    return (
        <div className="absolute inset-0 z-30 grid place-items-center p-6">
            <section
                role="dialog"
                aria-label={say(title)}
                data-written
                className={`${plate} animate-enter grid w-full max-w-2xl gap-5 bg-[#fff4e6] p-7 text-[#351d2d]`}
            >
                <h2 className="text-3xl">{say(title)}</h2>
                <ol className="grid gap-3.5 text-xl leading-snug font-semibold">
                    {steps.map((step, i) => (
                        <li key={step.en} className="flex gap-3">
                            <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                {i + 1}
                            </span>
                            {say(step)}
                        </li>
                    ))}
                </ol>
                <button
                    type="button"
                    onClick={() => run.ready()}
                    className={`${button} flex items-center gap-2 justify-self-center bg-[#ba4374] px-8 text-xl text-white`}
                >
                    {say({ en: 'Ready', vi: 'Sẵn sàng' })}
                    <CornerDownLeft aria-hidden className="size-5" />
                </button>
            </section>
        </div>
    );
}

/** The sentence of round 1 as long as it counts, and the seconds after it. */
function Warning({ run }: { run: TreeRun }) {
    const say = useText();
    const bar = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        if (bar.current) bar.current.style.width = `${run.left * 100}%`;
    });
    const now = dangers[run.game.step];
    if (!now) return null;
    return (
        <section
            data-written
            className={`${plate} absolute bottom-5 left-1/2 z-20 w-[min(44rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-5 py-3.5 text-center text-[#351d2d]`}
        >
            <p lang="en" className="text-2xl leading-snug">
                “{now.line.en}”
            </p>
            <p className="mt-1 text-base font-semibold">
                {say({
                    en: 'Where is it safe? Run there!',
                    vi: 'Chỗ nào an toàn? Chạy tới đó!',
                })}
            </p>
            <span className="mt-2.5 block h-4 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                <span ref={bar} className="block h-full bg-[#e08a2e]" />
            </span>
        </section>
    );
}

/** What you have told so far: it stays there and grows. */
function Story({ run }: { run: TreeRun }) {
    const say = useText();
    const meanings = useMeanings();
    const { topic, step } = run.game;
    if (!topic || !step) return null;
    return (
        <aside
            data-written
            className={`${plate} absolute top-46 left-4 z-10 w-76 bg-[#fff4e6] p-3 text-[#351d2d]`}
        >
            <h2 className="mb-1.5 text-base text-[#ba4374]">
                {say({ en: 'Your story', vi: 'Chuyện của bạn' })} ·{' '}
                {say(topics[topic].title)}
            </h2>
            <ol className="grid gap-1.5">
                {topics[topic].parts.slice(0, step).map(({ right }) => (
                    <li
                        key={right.en}
                        className="journey-pop rounded-md bg-[#bff0c8] px-2 py-1.5 text-base leading-tight"
                    >
                        <span lang="en">{right.en}</span>
                        {meanings && step < 3 && (
                            <span
                                lang="vi"
                                className="mt-0.5 block font-medium"
                            >
                                {right.vi}
                            </span>
                        )}
                    </li>
                ))}
            </ol>
        </aside>
    );
}

/** One exercise after a lost round. */
function Practice({ run, hides }: { run: TreeRun; hides: boolean }) {
    const all = drills(run.game.round);
    const [at, setAt] = useState(0);
    const drill = all[at];
    if (!drill) return null;
    return (
        <Exercise
            key={drill.id}
            drill={drill}
            n={at + 1}
            all={all.length}
            round={run.game.round}
            hides={hides}
            onMark={(right) => run.drilled(drill.id, right, drill.why)}
            onNext={() => {
                if (at + 1 < all.length) setAt(at + 1);
                else run.practised();
            }}
        />
    );
}
function Exercise({
    drill,
    n,
    all,
    round,
    hides,
    onMark,
    onNext,
}: {
    drill: Drill;
    n: number;
    all: number;
    round: Round;
    hides: boolean;
    onMark: (right: boolean) => void;
    onNext: () => void;
}) {
    const say = useText();
    const [picked, setPicked] = useState<number[]>([]);
    const [state, setState] = useState<'open' | 'wrong' | 'right'>('open');
    const options = drill.kind === 'choose' ? drill.options : drill.pieces;
    function pick(i: number) {
        if (state === 'right' || i < 0 || i >= options.length) return;
        if (drill.kind === 'choose') {
            const right = drill.right.includes(i);
            setPicked([i]);
            setState(right ? 'right' : 'wrong');
            onMark(right);
            return;
        }
        if (picked.includes(i))
            return setPicked(picked.filter((each) => each !== i));
        const now = [...picked, i];
        setPicked(now);
        setState('open');
        if (now.length < drill.pieces.length) return;
        const words = now.map((each) => drill.pieces[each]);
        const right = drill.orders.some((order) =>
            order.every((piece, k) => piece === words[k]),
        );
        setState(right ? 'right' : 'wrong');
        onMark(right);
        if (!right) setPicked([]);
    }
    usePress(
        [
            'Digit1',
            'Digit2',
            'Digit3',
            'Digit4',
            'Enter',
            'NumpadEnter',
            'Backspace',
        ],
        (code) => {
            if (hides) return;
            if (code.endsWith('Enter')) {
                if (state === 'right') onNext();
            } else if (code === 'Backspace') setPicked(picked.slice(0, -1));
            else pick(Number(code.at(-1)) - 1);
        },
    );
    if (hides) return null;
    return (
        <div className="absolute inset-0 z-15 grid place-items-center p-6 pt-36">
            <section
                role="dialog"
                aria-label={say({ en: 'Practice', vi: 'Luyện tập' })}
                data-written
                className={`${plate} animate-enter grid w-full max-w-3xl gap-4 bg-[#fff4e6] p-6 text-[#351d2d]`}
            >
                <p className="flex justify-between text-base text-[#ba4374]">
                    <span>
                        {say({
                            en: `Then round ${round} once more`,
                            vi: `Luyện xong thì vào lại hiệp ${round}`,
                        })}
                    </span>
                    <span>
                        {n}/{all}
                    </span>
                </p>
                <p className="text-2xl leading-snug">
                    <span lang="en">{drill.prompt.en}</span>
                    <span lang="vi" className="mt-1 block text-lg font-medium">
                        {drill.prompt.vi}
                    </span>
                </p>
                {drill.kind === 'order' && (
                    <p
                        lang="en"
                        className="min-h-11 border-b-2 border-dashed border-[#351d2d]/40 pb-2 text-xl leading-snug"
                    >
                        {picked.length ? (
                            picked.map((i) => drill.pieces[i]).join(' ')
                        ) : (
                            <span className="text-base font-medium opacity-60">
                                {say({
                                    en: 'Put the pieces in order',
                                    vi: 'Bấm các mảnh theo đúng thứ tự',
                                })}
                            </span>
                        )}
                    </p>
                )}
                <div className="grid gap-2.5">
                    {options.map((option, i) => {
                        const mine = picked.includes(i);
                        const color =
                            drill.kind === 'choose' && mine
                                ? state === 'right'
                                    ? 'bg-[#bff0c8]'
                                    : 'bg-[#ffd0d4]'
                                : 'bg-white';
                        return (
                            <button
                                key={option}
                                type="button"
                                data-option={i}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => pick(i)}
                                className={`${button} flex items-center gap-3 pt-2 pb-2 text-left text-lg leading-snug ${color} ${drill.kind === 'order' && mine ? 'opacity-40' : ''}`}
                            >
                                <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-base">
                                    {i + 1}
                                </span>
                                {option}
                            </button>
                        );
                    })}
                </div>
                {state === 'right' && (
                    <button
                        type="button"
                        onClick={onNext}
                        className={`${button} flex items-center gap-2 justify-self-end bg-[#ba4374] text-xl text-white`}
                    >
                        {say(
                            n < all
                                ? { en: 'Next', vi: 'Câu tiếp' }
                                : {
                                      en: 'Back to the tree',
                                      vi: 'Quay lại gặp cái cây',
                                  },
                        )}
                        <CornerDownLeft aria-hidden className="size-5" />
                    </button>
                )}
            </section>
        </div>
    );
}

/** Out of the flower: first its front, then the gear on the back. */
function Ticket({ calm }: { calm: boolean }) {
    const say = useText();
    const [back, setBack] = useState(calm);
    useEffect(() => {
        if (calm) return;
        const timer = setTimeout(() => setBack(true), 2600);
        return () => clearTimeout(timer);
    }, [calm]);
    const teeth = Array.from({ length: 9 }, (_, i) => (i / 9) * 360);
    return (
        <figure
            data-written
            className="journey-pop absolute top-24 right-10 z-10 w-76"
        >
            <div
                className={`relative transition-transform duration-700 transform-3d ${back ? 'rotate-y-180' : ''}`}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src="/journey/item-ticket.webp"
                    alt={say({
                        en: 'The sixth piece of the ticket',
                        vi: 'Mảnh vé thứ sáu',
                    })}
                    className="w-full backface-hidden"
                />
                <div className="absolute inset-0 rotate-y-180 backface-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/journey/item-ticket.webp"
                        alt=""
                        className="w-full -scale-x-100 brightness-95 sepia-[0.25]"
                    />
                    <svg
                        viewBox="0 0 100 70"
                        role="img"
                        aria-label={say({
                            en: 'A gear is drawn on the back',
                            vi: 'Mặt sau vẽ một bánh răng',
                        })}
                        className="absolute inset-0 size-full"
                    >
                        <g
                            transform="translate(50 36)"
                            fill="none"
                            stroke="#351d2d"
                            strokeWidth="2.4"
                            strokeLinejoin="round"
                        >
                            {teeth.map((turn) => (
                                <path
                                    key={turn}
                                    transform={`rotate(${turn})`}
                                    d="M-3.4 -14.6 L-2.6 -19.4 H2.6 L3.4 -14.6"
                                />
                            ))}
                            <circle r="15" />
                            <circle r="5.4" />
                        </g>
                    </svg>
                </div>
            </div>
        </figure>
    );
}

export function Hud({ game, covered, off }: HudProps<TreeRun>) {
    const { run, street, sound } = game;
    const say = useText();
    useRun(street as never);
    const hides = covered || off;
    const { phase, act } = run;
    const { round, step, topic, met } = run.game;
    const now = topic && step < 5 ? partOf(topic, step) : undefined;
    const wrong = run.hand.note?.right === false;
    return (
        <>
            {met && !act && !hides && <Score run={run} />}
            {phase === 'rules' && !hides && <Card run={run} />}
            {phase === 'hear' && !hides && <Warning run={run} />}
            {phase === 'drill' && (
                <Practice key={round} run={run} hides={hides} />
            )}
            {round === 3 && phase === 'ask' && step === 1 && (
                <>
                    {!hides && (
                        <Face
                            who="tree"
                            pose={wrong ? 'surprised' : 'confused'}
                        />
                    )}
                    <Choose
                        title={{
                            en: `The tree: "${said.summer.en}" What is true?`,
                            vi: `Cây kể: "${said.summer.en}" Vậy câu nào đúng?`,
                        }}
                        options={heard.options.map(({ en }) => ({ en }))}
                        hides={hides}
                        onPick={(i) => {
                            sound.effect('tap');
                            run.understand(i);
                        }}
                    />
                </>
            )}
            {round === 4 && phase === 'ask' && (
                <>
                    {!hides && (
                        <Face
                            who="tree"
                            pose={
                                step > 3
                                    ? 'happy'
                                    : wrong
                                      ? 'surprised'
                                      : 'confused'
                            }
                        />
                    )}
                    {!hides && <Story run={run} />}
                    {now && topic ? (
                        <Choose
                            key={`${topic} ${step}`}
                            aloud
                            title={{
                                en: `${step + 1}/5 · ${asksFor[step].en}`,
                                vi: `${step + 1}/5 · ${asksFor[step].vi} Câu nào kể tiếp được?`,
                            }}
                            options={now.options.map((en) => ({ en }))}
                            hides={hides}
                            onPick={(i) => {
                                sound.effect('tap');
                                if (run.speak(i))
                                    game.built(
                                        now.right.en,
                                        run.game.missed[`story ${step + 1}`] ??
                                            0,
                                    );
                            }}
                        />
                    ) : (
                        <Choose
                            title={{
                                en: 'What do you want to tell about?',
                                vi: 'Bạn muốn kể chuyện gì?',
                            }}
                            options={TOPICS.map((id) => topics[id].title)}
                            hides={hides}
                            onPick={(i) => {
                                sound.effect('tap');
                                run.choose(TOPICS[i]);
                            }}
                        />
                    )}
                </>
            )}
            {(act === 'ticket' || act === 'old' || act === 'bus') &&
                !run.game.end &&
                !hides && <Ticket calm={street.calm} />}
            {act && !run.game.end && !hides && (
                <button
                    type="button"
                    data-written
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={run.skip}
                    className={`${button} absolute right-4 bottom-4 z-10 flex items-center gap-1.5 bg-[#fff4e6] text-base text-[#351d2d]`}
                >
                    <X aria-hidden className="size-4" />
                    {say({ en: 'Skip', vi: 'Bỏ qua' })}
                </button>
            )}
            {!hides && <Reason note={run.hand.note} />}
            <Asking game={game} hides={hides} />
        </>
    );
}

/** What the tree has said, and what you have told it. */
export function Clues({ run }: { run: TreeRun }) {
    const { round, step, topic } = run.game;
    return (
        <div className="grid gap-4">
            <Said lines={said.hello} />
            {(round > 1 || step > 0) && (
                <Said
                    lines={dangers
                        .slice(0, round > 1 ? 3 : step)
                        .map(({ line }) => line)}
                />
            )}
            {(round > 3 || (round === 3 && step > 0)) && (
                <Said
                    lines={[
                        said.afraid,
                        {
                            en: 'I wish I had opened my flower.',
                            vi: regret.meaning,
                        },
                    ]}
                />
            )}
            {topic && step > 0 && (
                <Said
                    lines={topics[topic].parts
                        .slice(0, step)
                        .map(({ right }) => right)}
                />
            )}
        </div>
    );
}
