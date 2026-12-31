'use client';

/** The four frames before the first place. */
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { BuMood, Line } from '../data/types';
import { WORLD, coverView } from '../engine/camera';
import type { StageBu } from '../engine/stage';
import { Dialogue } from './dialogue';
import { InkButton, useGame } from './game';
import { Stage } from './stage';

type Frame = {
    background: string;
    bu?: [number, number, number];
    lines: Line[];
};

const FRAMES: Frame[] = [
    {
        background: 'room',
        bu: [0.5, 0.9, 0.38],
        lines: [
            {
                who: 'app',
                en: 'Your parcel has been delivered. 8:05 p.m.',
                vi: 'Gói hàng của bạn đã được giao. 20:05.',
            },
            {
                who: 'bu',
                bu: 'celebrate',
                en: "It's here! My birthday present is here!",
                vi: 'Tới rồi! Quà sinh nhật của mình tới rồi!',
            },
        ],
    },
    {
        background: 'doorstep',
        bu: [0.5, 0.94, 0.34],
        lines: [
            {
                who: 'bu',
                bu: 'confused',
                en: 'But... where is it?',
                vi: 'Nhưng... nó đâu rồi?',
            },
        ],
    },
    {
        background: 'footprint',
        bu: [0.34, 0.97, 0.3],
        lines: [
            {
                who: 'bu',
                bu: 'surprise',
                en: 'Somebody was here before me.',
                vi: 'Có người đã ở đây trước mình.',
            },
        ],
    },
    {
        background: 'silhouettes',
        bu: [0.5, 0.99, 0.28],
        lines: [
            {
                who: 'bu',
                bu: 'think',
                en: "One of them isn't telling the truth. Will you help me work it out?",
                vi: 'Một người trong số họ không nói thật. Bạn giúp mình tìm ra nhé?',
            },
        ],
    },
];

export function Comic({ onDone }: { onDone: () => void }) {
    const t = useTranslations('journey');
    const { sound, calm } = useGame();
    const [at, setAt] = useState(0);
    const [mood, setMood] = useState<BuMood | 'talk'>('idle');
    const clock = useRef({ now: 0, frame: 0, mood: 0, fresh: true });
    const frame = FRAMES[at];

    useEffect(() => {
        sound.weather(at === 0 ? 0.35 : 0.8);
        sound.effect(at === 0 ? 'ring' : 'page');
        clock.current.fresh = true;
    }, [sound, at]);

    const bu = (now: number): StageBu | null => {
        clock.current.now = now;
        const [x, y, size] = frame.bu!;
        return {
            x: x * WORLD.w,
            y: y * WORLD.h,
            height: size * WORLD.h,
            pose: { mood, t: Math.max(0, now - clock.current.mood) },
        };
    };

    return (
        <div className="absolute inset-0 flex flex-col">
            <Stage
                scene={{
                    kind: 'level',
                    background: `/journey/${frame.background}.webp`,
                    actors: [],
                    rain: at > 0,
                }}
                view={(size, now) => {
                    if (clock.current.fresh)
                        clock.current = {
                            ...clock.current,
                            frame: now,
                            fresh: false,
                        };
                    const view = coverView(size);
                    // Each frame comes a little closer while it is read.
                    const k = calm
                        ? 0
                        : Math.min(1, (now - clock.current.frame) / 9) * 0.07;
                    return {
                        x: view.x + (view.w * k) / 2,
                        y: view.y + (view.h * k) / 2,
                        w: view.w * (1 - k),
                        h: view.h * (1 - k),
                    };
                }}
                bu={bu}
                className="min-h-0 flex-1"
            />
            <div className="shrink-0 border-t-[3px] border-[#3b1d4f] bg-[#2a1745] px-3 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="mx-auto max-w-2xl">
                    <Dialogue
                        key={at}
                        lines={frame.lines}
                        onLine={(line) => {
                            clock.current.mood = clock.current.now;
                            setMood(
                                line.bu ??
                                    (line.who === 'bu' ? 'talk' : 'idle'),
                            );
                        }}
                        onDone={() =>
                            at + 1 < FRAMES.length ? setAt(at + 1) : onDone()
                        }
                    />
                </div>
            </div>
            <InkButton
                tone="night"
                data-play="skip"
                onClick={onDone}
                className="absolute top-16 right-3 text-sm"
            >
                {t('skip')}
            </InkButton>
            <p aria-live="polite" className="sr-only">
                {t('frame', { n: at + 1 })}
            </p>
        </div>
    );
}
