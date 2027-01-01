'use client';

/** The floating town: fourteen places on a winding path, and Bu walking between them. */
import { Check, Play, Skull, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Level, Skill } from '../data/types';
import {
    islandScale,
    islandView,
    type Look,
    type Size,
} from '../engine/camera';
import type { StageBu } from '../engine/stage';
import { next, type Progress } from '../logic/progress';
import { InkButton, paper, useGame } from './game';
import { Stage } from './stage';
import { cn } from '@/lib/utils';

export const NODES: [number, number][] = [
    [190, 665],
    [300, 620],
    [385, 568],
    [500, 552],
    [620, 580],
    [735, 630],
    [865, 652],
    [1000, 655],
    [1130, 625],
    [1120, 560],
    [1000, 515],
    [1120, 474],
    [1270, 455],
    [1405, 425],
];
export const SIDES: Record<Skill, [number, number]> = {
    vocabulary: [205, 548],
    grammar: [620, 700],
    listening: [1335, 652],
    reading: [1272, 543],
};
const BU_TALL = 108;
/** Bu stands behind the button of a place, not under it. */
const BEHIND = 24;
/** World pixels a second, and the longest walk anybody waits for. */
const PACE = 230;
const LONGEST = 2.2;

type Walk = {
    points: [number, number][];
    from: number;
    seconds: number;
    then?: () => void;
};

function along(points: [number, number][], share: number) {
    const legs = points
        .slice(1)
        .map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
    const total = legs.reduce((a, b) => a + b, 0);
    let left = total * share;
    let i = 0;
    while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
    const k = legs[i] ? Math.min(1, left / legs[i]) : 1;
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1] ?? points[i];
    return {
        x: ax + (bx - ax) * k,
        y: ay + (by - ay) * k,
        heading: bx >= ax ? 1 : -1,
        walked: total * share,
    };
}

export function Island({
    levels,
    progress,
    from,
    onOpen,
    onSide,
}: {
    levels: Level[];
    progress: Progress;
    /** The place just left, so Bu can walk on. */
    from?: number;
    onOpen: (n: number) => void;
    onSide: (skill: Skill) => void;
}) {
    const t = useTranslations('journey');
    const { sound, calm } = useGame();
    const target = next(progress.done, from);
    const [selected, setSelected] = useState(target);
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);
    const [flying, setFlying] = useState(!from && !calm);
    const [walking, setWalking] = useState(false);
    const state = useRef<{
        look: Look;
        aim: Look;
        at: [number, number];
        walk?: Walk;
        now: number;
        last: number;
        flyFrom?: number;
        stepped: number;
        size: Size;
    }>(null);
    state.current ??= (() => {
        const [x, y] = NODES[(from ?? target) - 1];
        return {
            look: flying
                ? { x: 800, y: 430, zoom: 0.45 }
                : { x, y: y - 90, zoom: 1 },
            aim: { x, y: y - 90, zoom: 1 },
            at: [x, y] as [number, number],
            now: 0,
            last: 0,
            stepped: 0,
            size: { w: 0, h: 0 },
        };
    })();

    function walkTo(n: number, then?: () => void) {
        const s = state.current!;
        const [x, y] = NODES[n - 1];
        // From where Bu is, through the places in between.
        const here = NODES.reduce(
            (best, p, i) =>
                Math.hypot(p[0] - s.at[0], p[1] - s.at[1]) <
                Math.hypot(NODES[best][0] - s.at[0], NODES[best][1] - s.at[1])
                    ? i
                    : best,
            0,
        );
        const step = n - 1 > here ? 1 : -1;
        const between: [number, number][] = [];
        for (let i = here + step; (n - 1 - i) * step > 0; i += step)
            between.push(NODES[i]);
        const points: [number, number][] = [[...s.at], ...between, [x, y]];
        const length = points
            .slice(1)
            .reduce(
                (sum, p, i) =>
                    sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]),
                0,
            );
        if (calm || length < 4) {
            s.at = [x, y];
            s.aim = { ...s.aim, x, y: y - 90 };
            then?.();
            return;
        }
        setWalking(true);
        s.walk = {
            points,
            from: s.now,
            seconds: Math.min(LONGEST, length / PACE),
            then,
        };
    }

    // Arriving: Bu goes on to the next place.
    useEffect(() => {
        sound.weather(0.35);
        if (!from || from === target) return;
        const timer = setTimeout(() => walkTo(target), 600);
        return () => clearTimeout(timer);
        // Once, on arrival.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const view = (size: Size, now: number) => {
        const s = state.current!;
        const dt = Math.min(0.05, now - s.last);
        s.last = now;
        s.now = now;
        s.size = size;
        if (s.walk) {
            const share = Math.min(1, (now - s.walk.from) / s.walk.seconds);
            const p = along(s.walk.points, share);
            s.at = [p.x, p.y];
            s.aim = { ...s.aim, x: p.x, y: p.y - 90 };
            if (share >= 1) {
                const { then } = s.walk;
                s.walk = undefined;
                setWalking(false);
                then?.();
            }
        }
        // The first visit flies in from far away.
        const slow = s.look.zoom < 0.95 && flying ? 1.5 : 6;
        const k = calm ? 1 : 1 - Math.exp(-slow * dt);
        s.look = {
            x: s.look.x + (s.aim.x - s.look.x) * k,
            y: s.look.y + (s.aim.y - s.look.y) * k,
            zoom: s.look.zoom + (s.aim.zoom - s.look.zoom) * k,
        };
        if (flying && s.look.zoom > 0.97) setFlying(false);
        return islandView(size, s.look);
    };

    const bu = (now: number): StageBu => {
        const s = state.current!;
        const walk = s.walk;
        let pose: StageBu['pose'] = {
            mood: now % 9 > 7 ? 'lookAround' : 'idle',
            t: now,
        };
        if (walk) {
            const p = along(
                walk.points,
                Math.min(1, (now - walk.from) / walk.seconds),
            );
            const distance = (p.walked / BU_TALL) * 350;
            // A footstep every half stride.
            if (Math.floor(distance / 90) !== s.stepped) {
                s.stepped = Math.floor(distance / 90);
                sound.effect('step');
            }
            pose = { mood: 'walk', t: 0, heading: p.heading, distance };
        }
        return {
            x: s.at[0],
            y: s.at[1] - BEHIND,
            height: BU_TALL,
            pose: { ...pose, hat: progress.ended },
        };
    };

    // Dragging looks around; two fingers come closer.
    const fingers = useRef(new Map<number, { x: number; y: number }>());
    const dragged = useRef(0);
    function zoom(by: number) {
        const s = state.current!;
        s.aim = {
            ...s.aim,
            zoom: Math.min(2.4, Math.max(0.6, s.aim.zoom * by)),
        };
    }
    function move(event: PointerEvent) {
        const before = fingers.current.get(event.pointerId);
        if (!before) return;
        const s = state.current!;
        const others = [...fingers.current].filter(
            ([id]) => id !== event.pointerId,
        );
        fingers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
        });
        if (others.length) {
            const [, other] = others[0];
            const was = Math.hypot(before.x - other.x, before.y - other.y);
            const is = Math.hypot(
                event.clientX - other.x,
                event.clientY - other.y,
            );
            if (was) zoom(is / was);
            return;
        }
        const scale = islandScale(s.size) * s.look.zoom;
        const dx = (event.clientX - before.x) / scale;
        const dy = (event.clientY - before.y) / scale;
        dragged.current +=
            Math.abs(event.clientX - before.x) +
            Math.abs(event.clientY - before.y);
        const x = Math.min(1500, Math.max(100, s.aim.x - dx));
        const y = Math.min(760, Math.max(150, s.aim.y - dy));
        s.aim = { ...s.aim, x, y };
        s.look = { ...s.look, x, y };
    }

    function choose(n: number) {
        setSelected(n);
        const [x, y] = NODES[n - 1];
        state.current!.aim = { ...state.current!.aim, x, y: y - 90 };
    }

    function open(n: number) {
        sound.start();
        // A second press while Bu is on the way goes straight in.
        if (walking && selected === n) return onOpen(n);
        choose(n);
        walkTo(n, () => onOpen(n));
    }

    const keys = useRef<(e: KeyboardEvent) => void>(null);
    useEffect(() => {
        keys.current = (e) => {
            const step = {
                ArrowRight: 1,
                ArrowUp: 1,
                ArrowLeft: -1,
                ArrowDown: -1,
            }[e.key];
            if (!step || document.querySelector('[role=dialog]')) return;
            e.preventDefault();
            const n = Math.min(14, Math.max(1, selected + step));
            choose(n);
            buttons.current[n - 1]?.focus({ preventScroll: true });
        };
    });
    useEffect(() => {
        const press = (e: KeyboardEvent) => keys.current?.(e);
        window.addEventListener('keydown', press);
        buttons.current[target - 1]?.focus({ preventScroll: true });
        return () => window.removeEventListener('keydown', press);
    }, [target]);

    const level = levels[selected - 1];
    const marker =
        'absolute grid place-items-center rounded-full border-[3px] border-[#3b1d4f] shadow-[0_4px_0_0_rgba(30,8,50,0.6)] cursor-pointer outline-offset-4 focus-visible:outline-4 focus-visible:outline-[#ffd36b]';
    const centred = { translate: '-50% -50%', scale: 'var(--unscale)' };

    return (
        <div
            className="absolute inset-0 touch-none bg-[linear-gradient(#2b1259,#453aa0)]"
            onPointerDown={(e) => {
                sound.start();
                if (flying && !(e.target as Element).closest('button')) {
                    // A tap on the sky skips the flight; a place must not move away
                    // from under the finger that opens it.
                    state.current!.look = { ...state.current!.aim };
                    setFlying(false);
                }
                dragged.current = 0;
                fingers.current.set(e.pointerId, {
                    x: e.clientX,
                    y: e.clientY,
                });
            }}
            onPointerMove={move}
            onPointerUp={(e) => fingers.current.delete(e.pointerId)}
            onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
            onPointerLeave={(e) => fingers.current.delete(e.pointerId)}
            onWheel={(e) => zoom(e.deltaY < 0 ? 1.12 : 0.89)}
        >
            <Stage
                scene={{ kind: 'island', lit: progress.done.length }}
                view={view}
                bu={bu}
                className="size-full"
            >
                {NODES.map(([x, y], i) => {
                    const n = i + 1;
                    const done = progress.done.includes(n);
                    const current = n === target;
                    const boss = n === 14;
                    return (
                        <button
                            key={n}
                            ref={(el) => {
                                buttons.current[i] = el;
                            }}
                            type="button"
                            data-node={n}
                            aria-label={t('node', {
                                n,
                                title: levels[i].title.en,
                                state: done
                                    ? 'done'
                                    : current
                                      ? 'current'
                                      : 'ahead',
                            })}
                            aria-current={current ? 'step' : undefined}
                            // A drag that ends on a place does not open it.
                            onClick={(e) =>
                                (e.detail === 0 || dragged.current < 12) &&
                                open(n)
                            }
                            onFocus={() => choose(n)}
                            className={cn(
                                marker,
                                'font-heading text-base font-extrabold',
                                boss
                                    ? 'size-14 bg-[#b3213f] text-white'
                                    : 'size-11',
                                !boss &&
                                    (done
                                        ? 'bg-[#2f9d6a] text-white'
                                        : current
                                          ? 'bg-[#e8468a] text-white'
                                          : 'bg-[#fff0cf] text-[#3b1d4f]'),
                                current && !walking && 'journey-pulse',
                                selected === n && 'ring-4 ring-[#ffd36b]',
                            )}
                            style={{ left: x, top: y, ...centred }}
                        >
                            {boss ? (
                                <Skull className="size-7" />
                            ) : n === 13 ? (
                                <Star
                                    className={cn(
                                        'size-5',
                                        done
                                            ? 'fill-white'
                                            : 'fill-[#ffc53d] text-[#a86b00]',
                                    )}
                                />
                            ) : done ? (
                                <Check className="size-5" strokeWidth={4} />
                            ) : (
                                n
                            )}
                        </button>
                    );
                })}
                {(Object.keys(SIDES) as Skill[])
                    .filter(
                        (skill) =>
                            progress.side.includes(skill) ||
                            progress.sideDone.includes(skill),
                    )
                    .map((skill) => {
                        const [x, y] = SIDES[skill];
                        const done = progress.sideDone.includes(skill);
                        return (
                            <button
                                key={skill}
                                type="button"
                                data-side={skill}
                                aria-label={t('side', {
                                    skill: t(`skill.${skill}`),
                                })}
                                onClick={() => onSide(skill)}
                                className={cn(
                                    marker,
                                    'size-10 text-lg font-extrabold',
                                    done
                                        ? 'bg-[#2f9d6a] text-white'
                                        : 'journey-pulse bg-[#7ad7ff] text-[#0b3552]',
                                )}
                                style={{ left: x, top: y, ...centred }}
                            >
                                +
                            </button>
                        );
                    })}
            </Stage>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div
                    className={cn(
                        paper,
                        'pointer-events-auto flex w-full max-w-md items-center gap-3 p-3',
                    )}
                    onPointerDown={(e) => e.stopPropagation()}
                >
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-[#c2306f] uppercase">
                            {selected === 14
                                ? t('boss')
                                : t('place', { n: selected })}
                            {level.optional && ` · ${t('optional')}`}
                        </p>
                        <p
                            lang="en"
                            className="font-heading truncate text-lg leading-tight font-extrabold"
                        >
                            {level.title.en}
                        </p>
                        <p
                            lang="vi"
                            className="truncate text-sm font-semibold text-[#7a4f8f]"
                        >
                            {level.title.vi}
                        </p>
                    </div>
                    <InkButton
                        tone="pink"
                        data-play="next"
                        onClick={() => open(selected)}
                        className="flex shrink-0 items-center gap-1.5"
                    >
                        <Play className="size-4 fill-current" />
                        {progress.done.includes(selected)
                            ? t('replayLevel')
                            : t('playLevel')}
                    </InkButton>
                </div>
            </div>
        </div>
    );
}
