import { useRef, useState } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Text } from '../../../../data/types';
import { Key } from '../../../../street/components/key';
import { Pin } from '../../../../street/components/pin';
import type { HudProps } from '../../../../street/chapter';
import { useFrames } from '../../../../street/hooks/use-frames';
import { KeySign, KeySigns, Panels } from '../../place/panels';
import { useText } from '../../place/text';
import type { RaceRun } from '../engine/run';

const words = {
    run: { en: 'Hold to run', vi: 'Giữ để chạy' },
    left: { en: "Bu's left", vi: 'Bên trái của Bu' },
    right: { en: "Bu's right", vi: 'Bên phải của Bu' },
    race: { en: 'The race', vi: 'Đường đua' },
    kien: { en: 'Mr. Kien', vi: 'Chú Kiên' },
} satisfies Record<string, Text>;

/** Both of you on the way round. */
function Progress({ run }: { run: RaceRun }) {
    const text = useText();
    const mine = useRef<HTMLSpanElement>(null);
    const his = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        const { share } = run;
        if (mine.current) mine.current.style.left = `${share.mine * 100}%`;
        if (his.current) his.current.style.left = `${share.his * 100}%`;
    });
    const dot = `${plate} absolute top-1/2 -translate-x-1/2 -translate-y-1/2 px-2 py-1 text-base whitespace-nowrap`;
    return (
        <div
            data-written
            aria-label={text(words.race)}
            className="absolute bottom-5 left-1/2 z-10 h-10 w-[34rem] -translate-x-1/2"
        >
            <div
                className={`${plate} absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 bg-[#fff4e6]`}
            />
            <span
                ref={his}
                className={`${dot} -mt-7 bg-[#a9cbe0] text-[#351d2d]`}
            >
                {text(words.kien)}
            </span>
            <span
                ref={mine}
                className={`${dot} z-10 bg-[#f2a3c0] text-[#351d2d]`}
            >
                Bu
            </span>
            <span className="absolute -right-8 text-2xl" aria-hidden>
                🏁
            </span>
        </div>
    );
}

export function Hud(props: HudProps<RaceRun>) {
    const { run, street } = props.game;
    const text = useText();
    const read = () => ({
        races: run.races && !run.desk.asking,
        space: run.space?.en,
        sides: run.sides,
        runs: run.races && run.game.stage !== 'bao' && !run.busy,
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
            {now.races && <Progress run={run} />}
            {now.runs && (
                <KeySigns>
                    <KeySign k="Shift">{text(words.run)}</KeySign>
                </KeySigns>
            )}
            {now.space && run.space && (
                <p
                    data-written
                    className={`${plate} animate-enter absolute bottom-20 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 bg-[#fbd452] px-5 py-3 text-xl text-[#351d2d]`}
                >
                    <Key>Space</Key> {text(run.space)}
                </p>
            )}
            {now.sides &&
                (['left', 'right'] as const).map((side) => (
                    <Pin
                        key={side}
                        street={street}
                        at={() => ({
                            x: run.you.x - 1.4,
                            y: 0.1,
                            z: side === 'left' ? 18.2 : 14.6,
                        })}
                    >
                        <span
                            className={`${plate} bg-[#fff4e6] px-2.5 py-1.5 text-base`}
                        >
                            {text(words[side])}
                        </span>
                    </Pin>
                ))}
        </Panels>
    );
}
