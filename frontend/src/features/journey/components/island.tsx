'use client';

/** A floating world: nine places on a winding path, and Bu walking between them. */
import { BookOpen, Check, Gamepad, Lock, Play, Skull } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
    islandScale,
    islandView,
    type Look,
    type Size,
} from '../engine/camera';
import type { StageBu } from '../engine/stage';
import {
    before,
    currentPlace,
    kindOf,
    lastPlace,
    placeState,
    standAt,
    type Kind,
} from '../logic/map';
import { PLACES, type PlaceId } from '../logic/places';
import { routesOf, type World } from '../worlds/world';
import { InkButton, paper, useGame } from './game';
import { Stage } from './stage';
import { cn } from '@/lib/utils';

const BU_TALL = 120;
/** The camera keeps to the middle of the island, lowered by half the card at the bottom. */
const LEVEL = 450;
const HALF_CARD = 42;
/** Bu stands behind a place, not under it: so far above its middle. */
const BEHIND: Record<Kind, number> = { play: 40, lesson: 32, boss: 62 };
const LOOKS: Record<Kind, string> = {
    play: 'journey-play w-[99px] rounded-full bg-[#e8468c] text-white',
    lesson: 'journey-lesson w-[64px] rounded-[12%_26%_26%_12%] bg-[#fff4e6] text-[#1d7a72]',
    boss: 'journey-boss w-[128px] rotate-45 rounded-[26%] bg-[#8e1230] text-[#ffd9a0]',
};
const ICONS = { play: Gamepad, lesson: BookOpen, boss: Skull };
/** World pixels a second, and the longest walk anybody waits for. */
const PACE = 230;
const LONGEST = 2.2;

type Walk = {
    points: [number, number][];
    from: number;
    seconds: number;
    /** How far behind its place Bu stops. */
    behind: number;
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
    world,
    done,
    onOpen,
}: {
    world: World;
    done: PlaceId[];
    onOpen: (id: PlaceId) => void;
}) {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const { island, title, titles } = world;
    const { spots: SPOTS, houses = [] } = island;
    const routes = routesOf(world);
    const t = useTranslations('journey.map');
    const { sound, calm } = useGame();
    const current = currentPlace(done, routes);
    /** Where the one big button goes: on, or to the last place again when all are done. */
    const target = current ?? done[done.length - 1] ?? PLACES[0];
    const [from] = useState(() => lastPlace(world.id));
    /** The locked place that was pressed. */
    const [refused, setRefused] = useState<PlaceId>();
    const heading = useRef<PlaceId>(undefined);
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);
    const main = useRef<HTMLButtonElement>(null);
    const [flying, setFlying] = useState(!from && !calm);
    const [walking, setWalking] = useState(false);
    const state = useRef<{
        look: Look;
        aim: Look;
        at: [number, number];
        behind: number;
        walk?: Walk;
        now: number;
        last: number;
        flyFrom?: number;
        stepped: number;
        size: Size;
    }>(null);
    state.current ??= (() => {
        const [x, y] = SPOTS[from ?? target];
        return {
            look: flying
                ? { x: 800, y: 430, zoom: 0.45 }
                : { x, y: LEVEL, zoom: 1 },
            aim: { x, y: LEVEL, zoom: 1 },
            at: [x, y] as [number, number],
            behind: BEHIND[kindOf(from ?? target)],
            now: 0,
            last: 0,
            stepped: 0,
            size: { w: 0, h: 0 },
        };
    })();

    function walkTo(id: PlaceId, then?: () => void) {
        const s = state.current!;
        const [x, y] = SPOTS[id];
        standAt(world.id, id);
        // From where Bu is, through the places in between.
        const spots = PLACES.map((each) => SPOTS[each]);
        const away = spots.map(([px, py]) =>
            Math.hypot(px - s.at[0], py - s.at[1]),
        );
        const here = away.indexOf(Math.min(...away));
        const n = PLACES.indexOf(id);
        const between =
            n > here
                ? spots.slice(here + 1, n)
                : spots.slice(n + 1, here).reverse();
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
            s.aim = { ...s.aim, x, y: LEVEL };
            s.behind = BEHIND[kindOf(id)];
            then?.();
            return;
        }
        setWalking(true);
        s.walk = {
            points,
            from: s.now,
            seconds: Math.min(LONGEST, length / PACE),
            behind: BEHIND[kindOf(id)],
            then,
        };
    }

    // Arriving: Bu goes on to the next place.
    useEffect(() => {
        sound.weather(0.35);
        if (!from || from === target) return standAt(world.id, target);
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
            s.aim = { ...s.aim, x: p.x, y: LEVEL };
            s.behind += (s.walk.behind - s.behind) * share;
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
        return islandView(size, {
            ...s.look,
            y: s.look.y + HALF_CARD / islandScale(size),
        });
    };

    const bu = (now: number): StageBu => {
        const s = state.current!;
        const walk = s.walk;
        let pose: StageBu['pose'] = {
            mood: !calm && now % 9 > 7 ? 'lookAround' : 'idle',
            t: calm ? 0 : now,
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
        // On a small screen the places grow, as .journey-place says, and Bu with them.
        const grown = Math.min(
            1.9,
            Math.max(1, 0.7 / (islandScale(s.size) * s.look.zoom || 1)),
        );
        return {
            x: s.at[0],
            y: s.at[1] - s.behind * grown,
            height: BU_TALL * grown,
            pose: { ...pose, hat: world.hat && done.includes('boss') },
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

    function lookAt(id: PlaceId) {
        const [x] = SPOTS[id];
        state.current!.aim = { ...state.current!.aim, x, y: LEVEL };
    }

    function open(id: PlaceId) {
        sound.start();
        if (placeState(id, done, routes) === 'locked') {
            sound.effect('wrong');
            setRefused(id);
            return lookAt(id);
        }
        setRefused(undefined);
        // A second press while Bu is on the way goes straight in.
        if (walking && heading.current === id) return onOpen(id);
        heading.current = id;
        lookAt(id);
        walkTo(id, () => onOpen(id));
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
            if (!step) return;
            e.preventDefault();
            const focused = buttons.current.indexOf(
                document.activeElement as HTMLButtonElement,
            );
            const at = focused < 0 ? PLACES.indexOf(target) : focused + step;
            buttons.current[
                Math.min(PLACES.length - 1, Math.max(0, at))
            ]?.focus({ preventScroll: true });
        };
    });
    useEffect(() => {
        const press = (e: KeyboardEvent) => keys.current?.(e);
        window.addEventListener('keydown', press);
        main.current?.focus({ preventScroll: true });
        return () => window.removeEventListener('keydown', press);
    }, []);

    const name = (id: PlaceId) =>
        id === 'boss'
            ? t('kind.boss')
            : t(`kind.${kindOf(id) as 'play' | 'lesson'}`, {
                  n: id.split('-')[1],
              });
    const wait = refused && before(refused, routes);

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
                scene={{
                    kind: 'island',
                    island,
                    lit: Math.round(
                        (done.length / PLACES.length) * houses.length,
                    ),
                }}
                view={view}
                bu={bu}
                className="size-full"
            >
                {PLACES.map((id, i) => {
                    const kind = kindOf(id);
                    const state = placeState(id, done, routes);
                    const Icon = ICONS[kind];
                    const Badge = { done: Check, locked: Lock }[
                        state as string
                    ];
                    const [x, y] = SPOTS[id];
                    return (
                        <button
                            key={id}
                            ref={(el) => {
                                buttons.current[i] = el;
                            }}
                            type="button"
                            data-node={id}
                            data-state={state}
                            title={name(id)}
                            aria-label={t('node', {
                                name: name(id),
                                title: titles[id][locale],
                                state,
                            })}
                            aria-current={
                                state === 'current' ? 'step' : undefined
                            }
                            aria-disabled={state === 'locked' || undefined}
                            // A drag that ends on a place does not open it.
                            onClick={(e) =>
                                (e.detail === 0 || dragged.current < 12) &&
                                open(id)
                            }
                            onFocus={(e) =>
                                // A press looks there by itself.
                                e.target.matches(':focus-visible') && lookAt(id)
                            }
                            className="journey-place group absolute cursor-pointer outline-none"
                            style={{ left: x, top: y }}
                        >
                            <span
                                className={cn(
                                    'grid place-items-center border-[3px] border-[#351d2d]',
                                    LOOKS[kind],
                                    kind === 'lesson'
                                        ? 'aspect-4/5 border-[#1d7a72]'
                                        : 'aspect-square',
                                    'group-focus-visible:outline-5 group-focus-visible:outline-offset-4 group-focus-visible:outline-white',
                                )}
                            >
                                <Icon
                                    aria-hidden
                                    strokeWidth={2.4}
                                    className={cn(
                                        'size-[58%]',
                                        kind === 'boss' && '-rotate-45',
                                    )}
                                />
                            </span>
                            {Badge && (
                                <span
                                    aria-hidden
                                    className={cn(
                                        'absolute -right-2 -bottom-2 grid size-9 place-items-center rounded-full border-[3px] border-[#351d2d] text-white',
                                        state === 'done'
                                            ? 'bg-[#1f8a54]'
                                            : 'bg-[#4b3a5e]',
                                    )}
                                >
                                    <Badge
                                        className="size-5"
                                        strokeWidth={3.5}
                                    />
                                </span>
                            )}
                        </button>
                    );
                })}
            </Stage>
            <div className="font-heading absolute top-[max(0.5rem,env(safe-area-inset-top))] left-2 rounded-xl border-[2.5px] border-[#3b1d4f] bg-[#fff6e6] px-3 py-1.5 leading-tight font-extrabold text-[#3b1d4f]">
                {title[locale]}
                <p className="flex items-center gap-2 text-xs text-[#c2306f]">
                    {t('progress', { done: done.length, all: PLACES.length })}
                    <span aria-hidden className="flex gap-0.5">
                        {PLACES.map((id) => (
                            <span
                                key={id}
                                className={cn(
                                    'h-2 w-3 rounded-full border border-[#3b1d4f]',
                                    done.includes(id)
                                        ? 'bg-[#1f8a54]'
                                        : id === current
                                          ? 'bg-[#fbd452]'
                                          : 'bg-white',
                                )}
                            />
                        ))}
                    </span>
                </p>
            </div>
            {world.ticket && done.includes('boss') && (
                // What you brought home from here
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={`/journey/${world.ticket}.webp`}
                    alt={t('ticket')}
                    title={t('ticket')}
                    className="absolute top-[calc(max(0.5rem,env(safe-area-inset-top))+4.25rem)] left-3 w-20 -rotate-6 drop-shadow-[0_3px_0_#3b1d4f]"
                />
            )}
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
                            {current ? name(current) : t('allDone')}
                        </p>
                        <p className="font-heading text-lg leading-tight font-extrabold">
                            {titles[target][locale]}
                        </p>
                        <p
                            role="status"
                            className="text-sm font-bold text-[#7a4f8f]"
                        >
                            {refused &&
                                (wait && !done.includes(wait)
                                    ? t('wait', {
                                          name: name(refused),
                                          first: name(wait),
                                      })
                                    : t('locked', { name: name(refused) }))}
                        </p>
                    </div>
                    <InkButton
                        ref={main}
                        tone="pink"
                        data-play="next"
                        onClick={() => open(target)}
                        className="flex shrink-0 items-center gap-1.5"
                    >
                        <Play aria-hidden className="size-4 fill-current" />
                        {current ? t('go') : t('again')}
                    </InkButton>
                </div>
            </div>
        </div>
    );
}
