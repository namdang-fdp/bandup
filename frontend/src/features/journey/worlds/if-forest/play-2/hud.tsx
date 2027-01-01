import {
    Eye,
    EyeOff,
    Fan,
    Flashlight,
    Glasses,
    Map as MapIcon,
    Siren,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Text } from '../../../data/types';
import type { HudProps } from '../../../street/chapter';
import { useFrames } from '../../../street/hooks/use-frames';
import {
    Asking,
    Bag,
    Face,
    Reason,
    Said,
    usePress,
    useRun,
    useText,
} from '../kit/hud';
import type { Phase } from './colonel';
import { DOUBTS } from './game';
import type { GardenRun } from './run';
import {
    FORM_NAMES,
    GIFT_IDS,
    GIFTS,
    ITEMS,
    NAMES,
    said,
    WISHERS,
    wishes,
} from './talk';

const ICONS = { torch: Flashlight, glasses: Glasses, fan: Fan, map: MapIcon };

/** Which of the four things is wished for? */
function Gifts({ run, hides }: { run: GardenRun; hides: boolean }) {
    const say = useText();
    const who = run.giving;
    usePress(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyE'], (code) => {
        if (hides || !who) return;
        const i = Number(code.at(-1)) - 1;
        if (i >= 0) run.give(GIFT_IDS[i]);
    });
    if (!who || hides) return null;
    const failed = run.hand.note?.right === false;
    return (
        <>
            <Face
                who={who}
                pose={
                    who === 'bay'
                        ? 'calm'
                        : who === 'pip'
                          ? failed
                              ? 'sad'
                              : 'smirk'
                          : failed
                            ? 'sad'
                            : 'tired'
                }
            />
            <section
                data-written
                aria-label={say({
                    en: 'What do you give?',
                    vi: 'Đưa món nào?',
                })}
                className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(50rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 pt-3 pb-4 text-[#351d2d]`}
            >
                <div className="mb-3 flex items-center justify-between gap-4">
                    <p className="text-lg leading-snug">
                        <span lang="en" className="block text-2xl">
                            “{wishes[who].wish.en}”
                        </span>
                        <span className="mt-1 block text-base font-semibold">
                            {say({
                                en: 'What is missing? Give the one thing that helps.',
                                vi: 'Người này đang thiếu gì? Đưa đúng món giúp được.',
                            })}
                        </span>
                    </p>
                    <button
                        type="button"
                        onClick={() => run.later()}
                        className={`${button} shrink-0 bg-[#e6d3df] text-base`}
                    >
                        {say({ en: 'Later', vi: 'Để sau' })}
                    </button>
                </div>
                <div className="grid grid-cols-4 gap-3">
                    {GIFT_IDS.map((id, i) => {
                        const Icon = ICONS[id];
                        const gone = WISHERS.some(
                            (each) =>
                                wishes[each].gift === id &&
                                run.game.gifts.includes(each),
                        );
                        return (
                            <button
                                key={id}
                                type="button"
                                data-gift={id}
                                disabled={gone}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => run.give(id)}
                                className={`${button} grid justify-items-center gap-1.5 bg-white py-3 text-lg leading-tight disabled:opacity-35`}
                            >
                                <Icon
                                    aria-hidden
                                    strokeWidth={2.2}
                                    className="size-9 text-[#ba4374]"
                                />
                                <span>
                                    <span className="mr-1.5 text-sm opacity-60">
                                        {i + 1}
                                    </span>
                                    {say(GIFTS[id])}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </section>
        </>
    );
}

const STATES: Record<Phase, { text: Text; color: string; Icon: typeof Eye }> = {
    march: {
        text: { en: 'Colonel looks away', vi: 'Đại Tá đang quay lưng' },
        color: 'bg-[#bff0c8]',
        Icon: EyeOff,
    },
    food: {
        text: { en: 'Colonel is eating', vi: 'Đại Tá đang ăn' },
        color: 'bg-[#bff0c8]',
        Icon: EyeOff,
    },
    warn: {
        text: { en: 'He is about to look!', vi: 'Sắp quay lại! Nấp đi!' },
        color: 'bg-[#fbd452]',
        Icon: Siren,
    },
    looks: {
        text: { en: 'He looks around!', vi: 'Đang nhìn quanh!' },
        color: 'bg-[#ff9a8f]',
        Icon: Eye,
    },
    waits: {
        text: { en: 'He waits for you', vi: 'Đại Tá chờ Bu vào hàng' },
        color: 'bg-[#fff4e6]',
        Icon: Eye,
    },
    line: {
        text: { en: 'March!', vi: 'Đi theo!' },
        color: 'bg-[#bff0c8]',
        Icon: EyeOff,
    },
};
const STOP = {
    text: { en: 'Stop!', vi: 'Dừng!' },
    color: 'bg-[#ff9a8f]',
    Icon: Siren,
};

/** What Colonel does, how sure he is, and how long a dream still lasts. */
function Guard({ run }: { run: GardenRun }) {
    const say = useText();
    const [now, setNow] = useState({
        phase: run.colonel.phase,
        goes: true,
        left: 0,
    });
    const bar = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        const { phase, goes } = run.colonel;
        const time = run.dream?.left ?? 0;
        const left = time === Infinity ? 0 : Math.ceil(time);
        if (phase !== now.phase || goes !== now.goes || left !== now.left)
            setNow({ phase, goes, left });
        if (bar.current) bar.current.style.width = `${run.inLine * 100}%`;
    });
    const { text, color, Icon } =
        now.phase === 'line' && !now.goes ? STOP : STATES[now.phase];
    const { dream } = run;
    return (
        <div
            data-written
            className="absolute top-20 left-4 z-10 grid justify-items-start gap-2 text-[#351d2d]"
        >
            <p
                className={`${plate} flex items-center gap-2.5 px-3 py-2 text-lg ${color}`}
            >
                <Icon aria-hidden strokeWidth={2.4} className="size-6" />
                {say(text)}
            </p>
            {dream?.id === 'key' ? (
                <div
                    className={`${plate} w-64 bg-[#fff4e6] px-3 py-2 text-base`}
                >
                    {say({ en: 'In line behind him', vi: 'Đi trong hàng' })}
                    <span className="mt-1.5 block h-3.5 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                        <span ref={bar} className="block h-full bg-[#4fae54]" />
                    </span>
                </div>
            ) : (
                <p
                    className={`${plate} flex items-center gap-2 bg-[#fff4e6] px-3 py-2 text-base`}
                >
                    {say({ en: 'Suspicion', vi: 'Mức nghi' })}
                    {Array.from({ length: DOUBTS }, (_, i) => (
                        <span
                            key={`${i} ${i < run.doubt}`}
                            className={`size-5 rounded-full border-2 border-[#351d2d] ${i < run.doubt ? 'journey-pop bg-[#e0312f]' : 'bg-white'}`}
                        />
                    ))}
                </p>
            )}
            {dream && dream.id !== 'key' && (
                <p
                    className={`${plate} journey-pop bg-[#f2a3c0] px-3 py-2 text-lg`}
                >
                    {say(FORM_NAMES[dream.id])} · {now.left}
                </p>
            )}
        </div>
    );
}

export function Hud({ game, covered, off }: HudProps<GardenRun>) {
    const { run, street } = game;
    useRun(street as never);
    const hides = covered || off;
    const { gifts, items, key } = run.game;
    return (
        <>
            {gifts.length === 3 &&
                !key &&
                !run.bush &&
                !run.ending &&
                !hides &&
                !run.hand.waits && <Guard run={run} />}
            {!hides && !run.ending && (
                <Bag
                    things={[
                        ...ITEMS.filter((id) => items.includes(id)).map(
                            (id) => NAMES[id],
                        ),
                        ...(key ? [NAMES.key] : []),
                    ]}
                />
            )}
            <Gifts run={run} hides={hides} />
            {!hides && <Reason note={run.hand.note} />}
            <Asking game={game} hides={hides} />
        </>
    );
}

/** What they wish for, and what Mrs. Bay has said. */
export function Clues({ run }: { run: GardenRun }) {
    const { gifts, told } = run.game;
    return (
        <div className="grid gap-4">
            <Said lines={said.hello.slice(0, 2)} />
            {gifts.length > 0 && (
                <Said lines={gifts.map((id) => wishes[id].wish)} />
            )}
            {told && <Said lines={said.key.slice(0, 1)} />}
        </div>
    );
}
