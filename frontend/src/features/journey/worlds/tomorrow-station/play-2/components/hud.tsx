import { Ear, Eye, Footprints, Radio, Send, Utensils } from 'lucide-react';
import { useRef } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Game, HudProps } from '../../../../street/chapter';
import { Key } from '../../../../street/components/key';
import { Pin } from '../../../../street/components/pin';
import { useFrames } from '../../../../street/hooks/use-frames';
import { away } from '../../../../street/logic/spot';
import { useKeys, useWatch, useWords } from '../../kit/hooks';
import { Choice, keepFocus, Why } from '../../kit/panels';
import { text } from '../../kit/words';
import { lampAt } from '../data/map';
import { BULBS, bulbs, wires, type BulbId } from '../data/talk';
import { MOST, RADIO, type StationRun } from '../engine/run';
import type { Doing } from '../engine/shadow';

const words = {
    shadow: text('The shadow', 'Cái bóng'),
    found: text('Found', 'Bị lộ'),
    radio: text('Put the radio down', 'Đặt radio dụ nó'),
    which: text(
        'Which word joins the two halves?',
        'Chữ nào nối được hai nửa tin?',
    ),
    leave: text('Another line first', 'Xem dây khác trước'),
    wrongBulb: text('The bulb jumps out!', 'Bóng đèn bật ra!'),
};
const DOING = {
    eat: {
        icon: Utensils,
        color: '#dff3da',
        words: text('is eating: go!', 'đang ăn: đi được!'),
    },
    warn: {
        icon: Ear,
        color: '#fbd452',
        words: text('has stopped chewing: hide!', 'ngừng nhai: nấp mau!'),
    },
    look: {
        icon: Eye,
        color: '#ffb3a1',
        words: text('is looking around', 'đang nhìn quanh!'),
    },
    tell: {
        icon: Ear,
        color: '#dff3da',
        words: text('is talking to itself', 'đang lẩm bẩm: nghe nhé'),
    },
    go: {
        icon: Footprints,
        color: '#fbd452',
        words: text('is on its way', 'đang đi chỗ khác'),
    },
    run: {
        icon: Radio,
        color: '#dff3da',
        words: text('runs to the radio', 'chạy tới cái radio'),
    },
    listen: {
        icon: Radio,
        color: '#dff3da',
        words: text('listens to the radio', 'mải nghe radio: đi được!'),
    },
} satisfies Record<Doing, { icon: unknown; color: string; words: unknown }>;

/** What it does now, because you cannot see and hear everything in the dark. */
function Watch({ run }: { run: StationRun }) {
    const say = useWords();
    useWatch(() => [run.shadow.doing, run.suspicion]);
    const { icon: Icon, color, words: does } = DOING[run.shadow.doing];
    return (
        <section
            data-written
            className={`${plate} absolute top-20 right-4 z-10 grid gap-2 bg-[#fff4e6] px-3 py-2.5 text-base text-[#351d2d]`}
        >
            <p
                role="status"
                className="flex items-center gap-2 rounded-md px-2 py-1"
                style={{ background: color }}
            >
                <Icon aria-hidden className="size-5" />
                {say(words.shadow)} {say(does)}
            </p>
            <p
                className="flex items-center gap-2 px-2"
                aria-label={`${say(words.found)} ${run.suspicion}/${MOST}`}
            >
                {say(words.found)}
                {Array.from({ length: MOST }, (_, i) => (
                    <Send
                        key={i}
                        aria-hidden
                        className={`size-6 ${i < run.suspicion ? 'fill-[#ba4374] text-[#351d2d]' : 'text-[#351d2d]/35'}`}
                    />
                ))}
            </p>
        </section>
    );
}

/** Over its head, or at the edge of the picture on the side where it is. */
function Where({ game: { run, street } }: { game: Game<StationRun> }) {
    useWatch(() => [run.shadow.doing]);
    const { icon: Icon, color } = DOING[run.shadow.doing];
    return (
        <Pin
            street={street}
            at={() => ({
                x: run.shadow.who.x,
                y: 2.1,
                z: run.shadow.who.z,
            })}
        >
            <span
                className={`${plate} grid size-11 place-items-center rounded-full`}
                style={{ background: color }}
            >
                <Icon aria-hidden className="size-6" />
            </span>
        </Pin>
    );
}

function RadioKey({ run }: { run: StationRun }) {
    const say = useWords();
    const bar = useRef<HTMLSpanElement>(null);
    useWatch(() => [run.wait > 0]);
    useFrames(() => {
        if (bar.current)
            bar.current.style.width = `${100 - (run.wait / RADIO) * 100}%`;
    });
    return (
        <button
            type="button"
            disabled={run.wait > 0}
            onMouseDown={keepFocus}
            onClick={run.decoy}
            className={`${button} absolute bottom-5 left-20 z-10 overflow-hidden bg-[#fff4e6] text-lg text-[#351d2d] disabled:opacity-80`}
        >
            <span
                ref={bar}
                aria-hidden
                className="absolute inset-y-0 left-0 bg-[#fbd452]"
            />
            <span className="relative flex items-center gap-2">
                <Key>Q</Key>
                <Radio aria-hidden className="size-6" /> {say(words.radio)}
            </span>
        </button>
    );
}

export function Hud({ game, covered, off }: HudProps<StationRun>) {
    const { run, street, sound } = game;
    const say = useWords();
    useWatch(() => [
        run.game.stage,
        run.game.taken.length,
        run.game.joined.length,
        run.asking,
        run.silly?.id,
        run.reason,
        run.fly,
        run.end,
        run.bag.length,
    ]);
    useKeys((code) => {
        if (code === 'KeyQ') run.decoy();
        if (code === 'Backspace') run.leave();
    }, covered || off);
    if (off) return null;
    const { asking, reason } = run;
    const hunting = run.game.stage === 'bulbs' && !run.fly;
    const wire = asking && wires[asking];
    return (
        <>
            {!covered && <Why reason={reason} />}
            {hunting && <Watch run={run} />}
            {hunting && <Where game={game} />}
            {hunting && !covered && <RadioKey run={run} />}
            {hunting &&
                BULBS.filter((id) => !run.game.taken.includes(id)).map((id) => (
                    <Pin
                        key={id}
                        street={street}
                        at={() =>
                            away(run.walk.you, lampAt[id]) < 7 && {
                                ...lampAt[id],
                                // Above the key you hold
                                y:
                                    run.walk.near?.kind === 'bulb' &&
                                    run.walk.near.id === id
                                        ? 2.45
                                        : 1.95,
                            }
                        }
                    >
                        <span
                            lang="en"
                            className={`${plate} bg-[#fff3a8] px-3 py-1 text-xl`}
                        >
                            {bulbs[id].word}
                        </span>
                    </Pin>
                ))}
            {wire && (
                <Choice
                    title={say(words.which)}
                    covered={covered}
                    wide
                    tried={run.tried}
                    options={run.bag.map((id) => ({
                        id,
                        label: (
                            <span lang="en" className="text-2xl">
                                {bulbs[id].word}
                            </span>
                        ),
                    }))}
                    onPick={(id) => {
                        sound.effect('tap');
                        run.join(id as BulbId);
                    }}
                >
                    <p
                        lang="en"
                        className="rounded-md bg-white px-4 py-3 text-2xl leading-snug"
                    >
                        {wire.before}{' '}
                        <span className="inline-block min-w-32 border-b-4 border-[#ba4374] text-center text-[#ba4374]">
                            ?
                        </span>{' '}
                        {wire.after}
                    </p>
                    <button
                        type="button"
                        onMouseDown={keepFocus}
                        onClick={run.leave}
                        className="flex items-center gap-2 justify-self-end text-base underline"
                    >
                        <Key>⌫</Key> {say(words.leave)}
                    </button>
                </Choice>
            )}
        </>
    );
}
