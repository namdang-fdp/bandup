import { useEffect, useEffectEvent } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { HudProps } from '../../../street/chapter';
import { Called, Tasks, useText, useTurn } from '../kit/hud';
import { End, Said } from '../kit/pages';
import type { TinyRun } from './run';
import { ALL, outcome, turnings } from './talk';

const words = {
    says: { en: 'Na calls', vi: 'Na gọi' },
    run: {
        en: 'Hold Shift and run there. Nothing bad happens if you are wrong.',
        vi: 'Giữ Shift, chạy vào đúng lối đó. Nhầm thì gà tha về ổ thôi.',
    },
    hide: {
        en: 'Run to the teapot and press E.',
        vi: 'Giữ Shift, chạy tới cái ấm đúng giá rồi bấm E.',
    },
    which: {
        en: 'Which picture goes on the postcard? Any is fine.',
        vi: 'Gửi tấm hình nào cho bạn của Na? Tấm nào cũng được.',
    },
    keys: { en: 'Press 1, 2 or 3', vi: 'Bấm 1, 2 hoặc 3' },
    card: { en: 'Postcard', vi: 'Bưu thiếp' },
} as const;
const CARDS = [
    { en: 'The hen and a house', vi: 'Con gà và căn nhà' },
    { en: 'The market and the school', vi: 'Khu chợ và trường học' },
    { en: 'The whole world', vi: 'Cả thế giới' },
] as const;

/** Three little drawings, in the colours of the market. */
function Picture({ card }: { card: number }) {
    const ink = {
        stroke: '#351d2d',
        strokeWidth: 3,
        strokeLinejoin: 'round',
    } as const;
    return (
        <svg
            viewBox="0 0 200 130"
            aria-hidden
            className="w-full rounded-md border-2 border-[#351d2d] bg-[#a8dfe8]"
        >
            <rect y={100} width={200} height={30} fill="#f5ddb0" />
            {card === 0 && (
                <>
                    <g {...ink}>
                        <rect
                            x={22}
                            y={70}
                            width={44}
                            height={36}
                            fill="#fffaf0"
                        />
                        <path d="M14 72 44 46l30 26Z" fill="#d9743f" />
                        <rect
                            x={38}
                            y={86}
                            width={12}
                            height={20}
                            fill="#a8683f"
                        />
                    </g>
                    <g {...ink}>
                        <path
                            d="M140 106v16M156 106v16"
                            stroke="#f2a52c"
                            strokeWidth={6}
                        />
                        <ellipse
                            cx={148}
                            cy={78}
                            rx={40}
                            ry={32}
                            fill="#fdf3e4"
                        />
                        <path
                            d="M184 62c14-10 14-24 4-30-4 14-12 20-22 22Z"
                            fill="#c9793f"
                        />
                        <circle cx={118} cy={40} r={20} fill="#fdf3e4" />
                        <path
                            d="M108 22c0-12 8-12 10-4 4-8 12-4 10 6Z"
                            fill="#d93a3f"
                        />
                        <path d="M100 40 84 46l16 6Z" fill="#f2a52c" />
                    </g>
                    <circle cx={112} cy={38} r={3.5} fill="#351d2d" />
                </>
            )}
            {card === 1 && (
                <g {...ink}>
                    <rect x={14} y={62} width={74} height={46} fill="#fff4e6" />
                    <path d="M8 62 20 42h62l12 20Z" fill="#e0559a" />
                    <circle cx={34} cy={92} r={9} fill="#dc3b38" />
                    <circle cx={54} cy={92} r={9} fill="#f59a2e" />
                    <circle cx={72} cy={92} r={8} fill="#3f8a4a" />
                    <rect
                        x={114}
                        y={50}
                        width={72}
                        height={58}
                        fill="#fbd452"
                    />
                    <path d="M108 52 150 26l42 26Z" fill="#8f67b8" />
                    <rect
                        x={142}
                        y={84}
                        width={16}
                        height={24}
                        fill="#a8683f"
                    />
                    <rect
                        x={122}
                        y={64}
                        width={14}
                        height={12}
                        fill="#fffaf7"
                    />
                    <rect
                        x={164}
                        y={64}
                        width={14}
                        height={12}
                        fill="#fffaf7"
                    />
                    <path d="M92 30q8 8 0 16M100 24q14 14 0 28" fill="none" />
                </g>
            )}
            {card === 2 && (
                <g {...ink}>
                    <circle cx={100} cy={66} r={46} fill="#4fb0cf" />
                    <path
                        d="M70 40q20-14 32 0t-10 26q-22 6-30-8Z"
                        fill="#5fa04e"
                    />
                    <path
                        d="M108 74q22-10 30 4t-20 26q-18-8-10-30Z"
                        fill="#5fa04e"
                    />
                    <path
                        d="m30 24 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z"
                        fill="#fbd452"
                    />
                    <path
                        d="m170 18 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z"
                        fill="#fbd452"
                    />
                </g>
            )}
        </svg>
    );
}

function Cards({ run }: { run: TinyRun }) {
    const text = useText();
    const press = useEffectEvent((event: KeyboardEvent) => {
        const digit = /^(?:Digit|Numpad)([1-3])$/.exec(event.code);
        if (digit && !event.repeat) run.take(Number(digit[1]) - 1);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
    return (
        <section
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(52rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 pt-3 pb-3.5 text-[#351d2d]`}
        >
            <p className="mb-2 text-[18px] font-semibold">
                {text(words.which)}
            </p>
            <div className="grid grid-cols-3 gap-3">
                {CARDS.map((card, i) => (
                    <button
                        key={card.en}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => run.take(i)}
                        className={`${button} grid gap-2 bg-white p-2 text-base`}
                    >
                        <Picture card={i} />
                        <span>
                            {i + 1}. {text(card)}
                        </span>
                    </button>
                ))}
            </div>
            <p className="mt-2 text-base opacity-75">{text(words.keys)}</p>
        </section>
    );
}

/** The card that Na writes, with your sentence on it when it is right. */
function Postcard({ run }: { run: TinyRun }) {
    const text = useText();
    const { card } = run.tale.game;
    if (card === undefined) return null;
    return (
        <div
            data-written
            className={`${plate} journey-pop absolute top-24 left-8 z-10 w-80 -rotate-2 bg-white p-4 text-[#351d2d]`}
        >
            <h2 className="mb-2 text-lg">{text(words.card)}</h2>
            <Picture card={card} />
            <p
                lang="en"
                className="mt-2 min-h-14 border-b-2 border-dotted border-[#351d2d]/50 text-xl leading-snug"
            >
                {run.posted}
            </p>
            <p className="mt-1 text-right text-lg">Na</p>
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<TinyRun>) {
    const { run, street, say } = game;
    useTurn(street);
    if (off) return null;
    const { turning } = run;
    return (
        <>
            {!covered && turning && (
                <Called
                    who={words.says}
                    line={turning.call}
                    how={turning === turnings.teapot ? words.hide : words.run}
                    say={say}
                />
            )}
            {!covered && run.cards && <Cards run={run} />}
            {!covered &&
                !run.cards &&
                (run.posted || run.tale.task?.id.startsWith('card')) && (
                    <Postcard run={run} />
                )}
            <Tasks game={game} covered={covered} />
        </>
    );
}

export const Clues = ({ run }: { run: TinyRun }) => (
    <Said run={run} tasks={ALL} />
);
export const Ending = ({
    run,
    onAgain,
}: {
    run: TinyRun;
    onAgain: () => void;
}) => <End run={run} tasks={ALL} outcome={outcome} onAgain={onAgain} />;
