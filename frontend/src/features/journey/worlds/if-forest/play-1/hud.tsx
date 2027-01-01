import { useLocale } from 'next-intl';
import { useRef } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../street/chapter';
import { Key } from '../../../street/components/key';
import { Pin } from '../../../street/components/pin';
import { useFrames } from '../../../street/hooks/use-frames';
import {
    Asking,
    Reason,
    Rules,
    Sign,
    Said,
    usePress,
    useRun,
    useText,
} from '../kit/hud';
import { LANES, type LaneId } from '../place/spots';
import { stoneAt, type GateRun } from './run';
import { ORDER, RULES, SIGNS, said } from './talk';

/** The three keys that count in the tunnel. Which one helps is the question. */
function Keys() {
    const say = useText();
    return (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-base font-semibold">
            <span className="flex items-center gap-1.5">
                <Key>Q</Key> {say({ en: 'whistle', vi: 'huýt sáo' })}
            </span>
            <span className="flex items-center gap-1.5">
                <Key>F</Key> {say({ en: 'torch', vi: 'đèn pin' })}
            </span>
        </p>
    );
}

/** The board of Ms. Lam, as large as it is important. */
function Board({ run }: { run: GateRun }) {
    const say = useText();
    usePress(['KeyE', 'Enter'], () => run.close());
    return (
        <div className="absolute inset-0 z-30 grid place-items-center p-6">
            <section
                role="dialog"
                aria-label={say({
                    en: 'The rules of the forest',
                    vi: 'Luật của rừng',
                })}
                data-written
                className={`${plate} animate-enter grid w-full max-w-3xl gap-5 bg-[#e9bf8c] p-7 text-[#351d2d]`}
            >
                <h2 className="text-3xl">
                    {say({
                        en: 'The rules of the forest',
                        vi: 'Luật của rừng',
                    })}
                </h2>
                <p className="text-lg leading-snug font-semibold">
                    {say({
                        en: 'The tunnel has three hard places. Each one needs one of these rules.',
                        vi: 'Trong hang có ba chỗ khó. Mỗi chỗ cần đúng một luật dưới đây.',
                    })}
                </p>
                <ol className="grid gap-3" lang="en">
                    {ORDER.map((id, i) => (
                        <li
                            key={id}
                            className={`${plate} flex items-center gap-4 bg-[#fffaf0] px-4 py-3.5 text-2xl leading-tight`}
                        >
                            <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-[#351d2d] bg-[#fbd452] text-lg">
                                {i + 1}
                            </span>
                            {RULES[id].en}
                        </li>
                    ))}
                </ol>
                <div className="flex items-center justify-between gap-4">
                    <div className="grid gap-2">
                        <Keys />
                        <p className="text-base font-semibold">
                            {say({
                                en: 'The rules stay on the left side while you are in there.',
                                vi: 'Vào hang rồi, luật vẫn nằm bên trái màn hình cho bạn xem lại.',
                            })}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => run.close()}
                        className={`${button} flex shrink-0 items-center gap-2 bg-[#ba4374] px-6 text-xl text-white`}
                    >
                        <Key>E</Key>
                        {say({ en: 'Got it', vi: 'Đọc rồi' })}
                    </button>
                </div>
            </section>
        </div>
    );
}

/** How long the stones are still there. */
function Flood({ run }: { run: GateRun }) {
    const say = useText();
    const bar = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        if (bar.current) bar.current.style.width = `${run.water * 100}%`;
    });
    return (
        <div
            data-written
            className={`${plate} absolute top-20 left-4 z-10 w-56 bg-[#fff4e6] px-3 py-2 text-base text-[#351d2d]`}
        >
            {say({ en: 'The water', vi: 'Nước dâng' })}
            <span className="mt-1.5 block h-3.5 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                <span ref={bar} className="block h-full bg-[#5aa7c4]" />
            </span>
        </div>
    );
}
const KEYS = ['A', 'W', 'D'];
const WAYS = [
    { en: 'left', vi: 'trái' },
    { en: 'middle', vi: 'giữa' },
    { en: 'right', vi: 'phải' },
];
function Stones({ game }: { game: Game<GateRun> }) {
    const { run, street } = game;
    const vi = useLocale() !== 'en';
    const { row } = run.game;
    return [0, 1, 2].map((n) => (
        <Pin
            key={`${row} ${n}`}
            street={street as never}
            at={() => run.crossing && { ...stoneAt(row, n), y: 0.45 }}
        >
            <span
                className={`${plate} flex items-center gap-1.5 bg-[#fbd452] px-2 py-1.5 text-base`}
            >
                <Key>{KEYS[n]}</Key>
                {vi ? WAYS[n].vi : WAYS[n].en}
            </span>
        </Pin>
    ));
}

export function Hud({ game, covered, off }: HudProps<GateRun>) {
    const { run, street } = game;
    const plain = street as never;
    useRun(plain);
    usePress(['KeyQ'], () => {
        if (!covered && !off) run.whistle();
    });
    const hides = covered || off;
    const now = run.game;
    const cave = now.read && !now.out && run.you.x > 14;
    return (
        <>
            {run.reading && !hides && <Board run={run} />}
            {cave && !run.reading && !hides && (
                <Rules
                    title={{
                        en: 'The rules of the forest',
                        vi: 'Luật của rừng',
                    }}
                    lines={ORDER.map((id, i) => ({
                        text: RULES[id],
                        done: i < now.cave,
                    }))}
                >
                    <Keys />
                </Rules>
            )}
            {now.cave > 2 &&
                !now.gate &&
                !hides &&
                (Object.keys(SIGNS) as LaneId[]).map((id) => (
                    <Sign
                        key={id}
                        street={plain}
                        at={{
                            x: (LANES[id][0] + LANES[id][1]) / 2,
                            y: 2.9,
                            z: -4.2,
                        }}
                        text={SIGNS[id]}
                        solved={false}
                        wide="max-w-44"
                    />
                ))}
            {!hides && run.game.built === 3 && run.game.row < 3 && (
                <>
                    <Flood run={run} />
                    <Stones game={game} />
                </>
            )}
            {!hides && <Reason note={run.hand.note} />}
            <Asking game={game} hides={hides} />
        </>
    );
}

/** The rules, and what the signs said. */
export function Clues({ run }: { run: GateRun }) {
    const { game } = run;
    return (
        <div className="grid gap-4">
            {game.read && <Said lines={ORDER.map((id) => RULES[id])} />}
            {game.out && <Said lines={Object.values(SIGNS)} />}
            {game.duy && <Said lines={said.camp} />}
        </div>
    );
}
