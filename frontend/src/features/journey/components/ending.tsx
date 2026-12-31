'use client';

/** The confession, the lights, the party, and the one thing nobody ordered. */
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { ending, type Act } from '../data/story';
import type { BuMood, Suspect } from '../data/types';
import { WORLD, coverView } from '../engine/camera';
import { Dialogue } from './dialogue';
import { InkButton, paper, useGame } from './game';
import { Stage } from './stage';
import { cn } from '@/lib/utils';

const COLOURS = ['#e8468a', '#ffd36b', '#7ad7ff', '#8ee0a8', '#fff6e6'];

function Confetti() {
    return (
        <div
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden"
        >
            {Array.from({ length: 44 }, (_, i) => (
                <span
                    key={i}
                    className="journey-confetti absolute top-0 h-3 w-2 rounded-[2px]"
                    style={{
                        left: `${(i * 37) % 100}%`,
                        background: COLOURS[i % COLOURS.length],
                        animationDuration: `${2.6 + ((i * 13) % 20) / 10}s`,
                        animationDelay: `-${((i * 29) % 30) / 10}s`,
                    }}
                />
            ))}
        </div>
    );
}

/** An old tin box with half a train ticket, a tree drawn on its back. */
function Ticket() {
    return (
        <figure className="journey-pop grid justify-items-center">
            <svg
                viewBox="0 0 220 150"
                className="w-64"
                role="img"
                aria-label="A torn train ticket with a tree drawn on it, in an old tin box"
            >
                <rect
                    x="14"
                    y="52"
                    width="192"
                    height="86"
                    rx="12"
                    fill="#8c9bb8"
                    stroke="#3b1d4f"
                    strokeWidth="4"
                />
                <rect
                    x="28"
                    y="64"
                    width="164"
                    height="62"
                    rx="6"
                    fill="#5c6b8c"
                />
                <path
                    d="M42 30h128l-8 14 12 12-10 13 9 16-9 11H42a12 12 0 0 0 0-24V54a12 12 0 0 0 0-24Z"
                    fill="#ffcf63"
                    stroke="#3b1d4f"
                    strokeWidth="4"
                    strokeLinejoin="round"
                />
                <g
                    fill="none"
                    stroke="#3b1d4f"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="journey-string"
                >
                    <path
                        pathLength="1"
                        d="M108 86V66M108 72l-10-8M108 70l11-9M108 66c-20 6-30-14-12-18-2-16 26-18 26-2 18-2 16 24-2 22-4 2-8 0-12-2Z"
                    />
                </g>
            </svg>
        </figure>
    );
}

export function Ending({
    culprit,
    onReplay,
    onMap,
}: {
    culprit: Suspect;
    onReplay: () => void;
    onMap: () => void;
}) {
    const t = useTranslations('journey');
    const { sound } = useGame();
    const [act, setAct] = useState<Act>('confession');
    const [mood, setMood] = useState<BuMood | 'talk'>('think');
    const party = act !== 'confession' && act !== 'dark';

    useEffect(() => {
        if (act === 'dark') {
            sound.weather(0);
            const timer = setTimeout(() => setAct('party'), 2200);
            return () => clearTimeout(timer);
        }
        if (act === 'party') {
            sound.effect('win');
            sound.weather(0);
        }
        if (act === 'box' || act === 'ticket') sound.effect('clue');
    }, [act, sound]);

    const script =
        act !== 'dark' && act !== 'after'
            ? ending(culprit)[act]
            : undefined;

    return (
        <div className="absolute inset-0 flex flex-col">
            <div className="relative min-h-0 flex-1">
                <Stage
                    scene={{
                        kind: 'level',
                        background: `/journey/${party ? 'party' : `end-${culprit}`}.webp`,
                        actors: [],
                        rain: false,
                    }}
                    view={(size) => coverView(size)}
                    bu={(now) =>
                        party
                            ? {
                                  x: 0.5 * WORLD.w,
                                  y: 0.93 * WORLD.h,
                                  height: 0.4 * WORLD.h,
                                  pose: { mood, t: now, hat: act !== 'party' },
                              }
                            : {
                                  x: 0.27 * WORLD.w,
                                  y: 0.96 * WORLD.h,
                                  height: 0.3 * WORLD.h,
                                  pose: { mood, t: now },
                              }
                    }
                    className="size-full"
                />
                {(act === 'box' || act === 'ticket') && (
                    // Above Bu's head, never over the face.
                    <div className="pointer-events-none absolute inset-x-0 top-14 grid justify-items-center">
                        {act === 'box' ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src="/journey/item-parcel-open.webp"
                                alt=""
                                className="journey-pop w-28 sm:w-36"
                            />
                        ) : (
                            <Ticket />
                        )}
                    </div>
                )}
            </div>
            {act === 'dark' && (
                <div className="journey-night absolute inset-0 grid place-items-center bg-[#05020b]">
                    <p className="font-heading animate-enter text-2xl font-extrabold text-[#8d74b0]">
                        ...
                    </p>
                </div>
            )}
            {party && <Confetti />}
            {act === 'party' && (
                <h2 className="font-heading journey-pop absolute inset-x-0 top-[12%] text-center text-5xl font-extrabold text-[#ffd36b] [text-shadow:0_4px_0_#3b1d4f] sm:text-7xl">
                    SURPRISE!
                </h2>
            )}
            {script && (
                <div className="shrink-0 border-t-[3px] border-[#3b1d4f] bg-[#2a1745] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                    <div className="mx-auto max-w-2xl pt-3">
                        <Dialogue
                            key={act}
                            lines={script.lines}
                            onLine={(l) =>
                                setMood(
                                    l.bu ?? (l.who === 'bu' ? 'talk' : 'idle'),
                                )
                            }
                            onDone={() => setAct(script.next)}
                        />
                    </div>
                </div>
            )}
            {act === 'after' && (
                <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-[#160a2a]/75 p-4">
                    <div
                        className={cn(
                            paper,
                            'animate-enter grid w-full max-w-md gap-3 p-5 text-center',
                        )}
                    >
                        <p className="text-xs font-extrabold text-[#c2306f] uppercase">
                            {t('end.solved')}
                        </p>
                        <h2 className="font-heading text-3xl leading-tight font-extrabold">
                            {t('end.title')}
                        </h2>
                        <p className="font-semibold">{t('end.next')}</p>
                        <p className="font-semibold text-[#7a4f8f]">
                            {t('end.again')}
                        </p>
                        <InkButton
                            tone="pink"
                            data-play="replay"
                            autoFocus
                            onClick={onReplay}
                            className="text-center"
                        >
                            {t('end.replay')}
                        </InkButton>
                        <InkButton
                            data-play="map"
                            onClick={onMap}
                            className="text-center"
                        >
                            {t('end.map')}
                        </InkButton>
                    </div>
                </div>
            )}
        </div>
    );
}
