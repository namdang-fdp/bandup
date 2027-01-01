import { Ear } from 'lucide-react';
import { useState } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Text } from '../../../../data/types';
import { Pin } from '../../../../street/components/pin';
import type { HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { Card, KeySigns, Panels } from '../../place/panels';
import { useText } from '../../place/text';
import { TOP_Y } from '../../place/tower';
import { RUGS } from '../data/map';
import { things } from '../data/talk';
import type { BossRun } from '../engine/run';
import { PLUGS } from '../logic/game';

const words = {
    plugs: { en: 'Earplugs', vi: 'Nút tai' },
    rolls: {
        en: 'The drums roll: you hear nothing',
        vi: 'Trống đang dồn: nghe không rõ',
    },
    rests: { en: 'The drums rest: press R', vi: 'Trống nghỉ: bấm R nghe được' },
    go: { en: 'Ready', vi: 'Sẵn sàng' },
    seconds: { en: 'seconds', vi: 'giây' },
    piece: { en: 'The fourth piece of the ticket', vi: 'Mảnh vé thứ tư' },
    order: {
        en: 'Order: one detective hat',
        vi: 'Đặt hàng: một chiếc mũ thám tử',
    },
    to: {
        en: "To: Bu's new room, Detective Town",
        vi: 'Giao tới: phòng mới thuê của Bu, Thành Phố Thám Tử',
    },
    sent: { en: 'Ordered!', vi: 'Đã đặt!' },
} satisfies Record<string, Text>;

/** A detective hat in ink. */
const Hat = ({ className }: { className: string }) => (
    <svg viewBox="0 0 120 80" aria-hidden className={className}>
        <g stroke="#351d2d" strokeWidth={4} strokeLinejoin="round">
            <path
                d="M8 58c16-12 88-12 104 0-14 14-90 14-104 0z"
                fill="#c98f62"
            />
            <path
                d="M26 52c0-30 18-42 34-42s34 12 34 42c-16 8-52 8-68 0z"
                fill="#d9a273"
            />
            <path d="M26 46c16 9 52 9 68 0v7c-16 9-52 9-68 0z" fill="#7a4632" />
            <path
                d="M42 18v32M60 11v42M78 18v32"
                fill="none"
                strokeWidth={2}
                opacity={0.5}
            />
        </g>
    </svg>
);

/** The ticket from both sides. */
function Ticket() {
    const text = useText();
    return (
        <section
            data-written
            className={`${plate} animate-enter absolute top-24 right-8 z-10 grid w-80 justify-items-center gap-3 bg-[#fffaf0] p-5 text-[#351d2d]`}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src="/journey/item-ticket.webp"
                alt=""
                className="h-28 -rotate-3"
            />
            <div className="grid h-28 w-52 rotate-2 place-items-center border-2 border-dashed border-[#351d2d]/60 bg-[#f6e3c0]">
                <Hat className="h-20" />
            </div>
            <p className="text-lg">{text(words.piece)}</p>
        </section>
    );
}
/** On the boat Bu orders something. */
function Phone() {
    const text = useText();
    return (
        <section
            data-written
            className={`${plate} animate-enter absolute top-1/2 left-[7%] z-10 grid w-72 -translate-y-1/2 justify-items-center gap-4 rounded-3xl border-8 bg-[#eef3fb] p-5 text-center text-[#351d2d]`}
        >
            <Hat className="h-24" />
            <p className="text-xl leading-snug">{text(words.order)}</p>
            <p className="text-base leading-snug font-medium">
                {text(words.to)}
            </p>
            <p className="rounded-full bg-[#4fd08a] px-5 py-2 text-lg">
                {text(words.sent)}
            </p>
        </section>
    );
}
/** Mr. Kien's board, as he reads it. */
function Board({ lines }: { lines: readonly string[] }) {
    return (
        <section
            data-written
            lang="en"
            className="animate-enter absolute top-24 left-6 z-10 grid w-[25rem] gap-3 rounded-lg border-[10px] border-[#b87a52] bg-[#2f5a4c] p-5 text-2xl leading-snug font-semibold text-[#f4fff8]"
        >
            {lines.map((line) => (
                <p key={line}>{line}</p>
            ))}
        </section>
    );
}

export function Hud(props: HudProps<BossRun>) {
    const { run, street } = props.game;
    const text = useText();
    const read = () => ({
        plugs: run.game.plugs,
        fights: run.onTop && !run.busy && run.arena.phase !== 'card',
        rolls: run.arena.beat.rolls,
        left: run.arena.limit
            ? Math.max(0, Math.ceil(run.arena.limit.left))
            : undefined,
        total: run.arena.limit?.total ?? 1,
        rugs: run.onTop && !run.busy ? run.arena.rugs.join() : '',
        card: run.card,
        ticket: run.ticket,
        ship: run.ship,
        written:
            run.game.stage === 'quiet' || run.game.stage === 'end'
                ? run.written.join('|')
                : '',
    });
    const [now, setNow] = useState(read);
    useFrames(() => {
        const next = read();
        if (
            (Object.keys(next) as (keyof typeof next)[]).some(
                (key) => next[key] !== now[key],
            )
        )
            setNow(next);
    });
    return (
        <Panels {...props}>
            {now.card && (
                <Card
                    title={now.card.title}
                    steps={now.card.steps}
                    go={words.go}
                    covered={props.covered}
                    onGo={() => run.go()}
                />
            )}
            {now.fights && (
                <>
                    <KeySigns>
                        <p
                            data-written
                            data-plugs={now.plugs}
                            className={`${plate} flex items-center gap-2 bg-[#fff4e6] px-3 py-2.5 text-lg text-[#351d2d]`}
                        >
                            {text(words.plugs)}
                            {Array.from({ length: PLUGS }, (_, i) => (
                                <Ear
                                    key={`${i} ${i < now.plugs}`}
                                    aria-hidden
                                    strokeWidth={2.6}
                                    className={`size-7 ${i < now.plugs ? 'fill-[#fbd452]' : 'journey-pop opacity-25'}`}
                                />
                            ))}
                        </p>
                        <p
                            data-written
                            data-beat={now.rolls ? 'rolls' : 'rests'}
                            className={`${plate} px-3 py-2.5 text-lg text-[#351d2d] ${now.rolls ? 'bg-[#ff9d8f]' : 'bg-[#c9f0cf]'}`}
                        >
                            {text(now.rolls ? words.rolls : words.rests)}
                        </p>
                    </KeySigns>
                    {now.left !== undefined && (
                        <div
                            data-written
                            data-left={now.left}
                            className={`${plate} absolute bottom-5 left-1/2 z-10 w-80 -translate-x-1/2 bg-[#fff4e6] px-4 py-3 text-center text-xl text-[#351d2d]`}
                        >
                            {now.left} {text(words.seconds)}
                            <div className="mt-2 h-3.5 overflow-hidden rounded-full border-2 border-[#351d2d] bg-white">
                                <div
                                    className={`h-full ${now.left < 4 ? 'bg-[#e0312f]' : 'bg-[#fbd452]'}`}
                                    style={{
                                        width: `${Math.min(100, (now.left / now.total) * 100)}%`,
                                    }}
                                />
                            </div>
                        </div>
                    )}
                </>
            )}
            {now.rugs &&
                run.arena.rugs.map(
                    (thing, i) =>
                        thing && (
                            <Pin
                                key={thing}
                                street={street}
                                at={() => ({
                                    x: RUGS[i].x,
                                    y: TOP_Y + 1.95,
                                    z: RUGS[i].z - 0.55,
                                })}
                            >
                                <span
                                    data-rug={thing}
                                    className={`${plate} bg-[#fff4e6] px-3 py-2 text-lg`}
                                >
                                    {text(things[thing])}
                                </span>
                            </Pin>
                        ),
                )}
            {now.written && !now.ticket && !now.ship && (
                <Board lines={now.written.split('|')} />
            )}
            {now.ticket && <Ticket />}
            {now.ship && <Phone />}
        </Panels>
    );
}
