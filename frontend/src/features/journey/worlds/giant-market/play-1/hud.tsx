import { Check } from 'lucide-react';
import { useRef } from 'react';
import { plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../street/chapter';
import { useFrames } from '../../../street/hooks/use-frames';
import { Tasks, useText, useTurn } from '../kit/hud';
import { End, Said } from '../kit/pages';
import type { BakeryRun } from './run';
import { ALL, LIST, outcome, RECIPE } from './talk';

const words = {
    dough: { en: 'The dough', vi: 'Khối bột' },
    door: { en: 'the door', vi: 'cửa tiệm' },
    list: { en: 'Shopping list', vi: 'Giấy đi chợ' },
    next: { en: 'choose a piece', vi: 'chọn mẩu giấy' },
} as const;

/** The paper on the wall. What the dough covers comes out when you have asked. */
function Recipe({ run }: { run: BakeryRun }) {
    const text = useText();
    const { tale } = run;
    const now = RECIPE.rows.find(({ id }) => !tale.passed(id))?.id;
    return (
        <div className="grid gap-1">
            <h2 className="text-lg leading-tight">
                Banana cake{' '}
                <span lang="vi" className="text-base font-medium">
                    · {text(RECIPE.title)}
                </span>
            </h2>
            <ul className="grid gap-1 text-[17px] leading-tight">
                {RECIPE.rows.map((row) => {
                    const done = tale.passed(row.id);
                    const hidden = 'hidden' in row && !done;
                    return (
                        <li
                            key={row.id}
                            className={`flex items-start gap-1.5 rounded px-1.5 py-1 ${row.id === now ? 'bg-[#fbd452]' : ''}`}
                        >
                            <span className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded border-2 border-[#351d2d] bg-white">
                                {done && (
                                    <Check
                                        aria-hidden
                                        className="size-4 text-[#1d7a72]"
                                        strokeWidth={4}
                                    />
                                )}
                            </span>
                            <span>
                                <span lang="en" className="block font-bold">
                                    {hidden ? (
                                        <>
                                            <span
                                                aria-label="?"
                                                className="mr-1 inline-block h-4.5 w-20 rounded-full bg-[#f3d9a4] align-middle shadow-[inset_0_-3px_0_#dbb877]"
                                            />
                                            {row.id}
                                        </>
                                    ) : done ? (
                                        row.done
                                    ) : (
                                        row.en
                                    )}
                                </span>
                                {done && (
                                    <span lang="vi" className="block text-base">
                                        {row.vi}
                                    </span>
                                )}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/** How near the dough is to the door. */
function Dough({ run }: { run: BakeryRun }) {
    const text = useText();
    const bar = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        const own = bar.current;
        if (!own) return;
        own.style.width = `${run.dough * 100}%`;
        own.style.background = run.dough > 0.78 ? '#e0312f' : '#f0a93e';
    });
    return (
        <p className="flex items-center gap-2 text-base leading-none">
            {text(words.dough)}
            <span className="h-4 flex-1 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                <span ref={bar} className="block h-full" />
            </span>
            {text(words.door)}
        </p>
    );
}

const ICONS = {
    listMilk: (
        <path
            d="M9 3h6v4l2 4v10H7V11l2-4z"
            fill="#fff"
            stroke="#351d2d"
            strokeWidth="1.8"
        />
    ),
    listEggs: (
        <>
            <ellipse
                cx="8.5"
                cy="14"
                rx="4.6"
                ry="6"
                fill="#fbe9d0"
                stroke="#351d2d"
                strokeWidth="1.8"
            />
            <ellipse
                cx="16"
                cy="15"
                rx="4.4"
                ry="5.6"
                fill="#fff"
                stroke="#351d2d"
                strokeWidth="1.8"
            />
        </>
    ),
    listSalt: (
        <>
            <path
                d="M7 9h10l1.5 12h-13z"
                fill="#a9cbe0"
                stroke="#351d2d"
                strokeWidth="1.8"
            />
            <path d="M8 4h8v5H8z" fill="#351d2d" />
        </>
    ),
} as const;
/** Three pictures, and the piece you have put next to each. */
function List({ run }: { run: BakeryRun }) {
    const text = useText();
    const { said } = run.tale.game;
    return (
        <div
            data-written
            className={`${plate} journey-pop absolute top-28 left-4 z-10 w-80 -rotate-1 bg-white p-4 text-[#351d2d]`}
        >
            <h2 className="mb-2 border-b-2 border-dashed border-[#351d2d]/40 pb-1 text-xl">
                Shopping list{' '}
                <span className="text-base font-medium">
                    · {text(words.list)}
                </span>
            </h2>
            <ul className="grid gap-2">
                {LIST.map(({ id, meaning }) => (
                    <li key={id} className="flex items-center gap-3">
                        <svg
                            viewBox="0 0 24 24"
                            className="size-11"
                            aria-hidden
                        >
                            {ICONS[id as keyof typeof ICONS]}
                        </svg>
                        {said[id] ? (
                            <span className="journey-pop rounded bg-[#ffe9a8] px-2 py-1 leading-tight">
                                <span lang="en" className="block text-lg">
                                    {said[id]}
                                </span>
                                <span
                                    lang="vi"
                                    className="text-base font-medium"
                                >
                                    {meaning}
                                </span>
                            </span>
                        ) : (
                            <span
                                className={`flex-1 rounded border-2 border-dashed px-2 py-2 text-base ${run.tale.task?.id === id ? 'border-[#ba4374] bg-[#ffe3ee]' : 'border-[#351d2d]/40 opacity-60'}`}
                            >
                                {text(words.next)}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<BakeryRun>) {
    const { run, street } = game;
    useTurn(street);
    if (off) return null;
    const { tale } = run;
    const cooks = tale.passed('meet') && !tale.passed('garlic');
    const writes =
        tale.is('list') &&
        (!!tale.task || LIST.some(({ id }) => tale.game.said[id]));
    return (
        <>
            {cooks && !covered && (
                <aside
                    data-written
                    className={`${plate} absolute top-20 left-4 z-10 grid w-64 gap-2.5 bg-[#fff4e6] p-3 text-[#351d2d]`}
                >
                    <Dough run={run} />
                    <Recipe run={run} />
                </aside>
            )}
            {writes && !covered && <List run={run} />}
            <Tasks game={game} covered={covered} />
        </>
    );
}

export const Clues = ({ run }: { run: BakeryRun }) => (
    <Said run={run} tasks={ALL} />
);
export const Ending = ({
    run,
    onAgain,
}: {
    run: BakeryRun;
    onAgain: () => void;
}) => <End run={run} tasks={ALL} outcome={outcome} onAgain={onAgain} />;
