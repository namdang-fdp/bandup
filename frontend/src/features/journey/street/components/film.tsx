'use client';

/** Plays a list of shots by itself. It has a clock of its own, so it can wait. */
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { button, plate } from '@/features/town/components/plate';
import { NAMES } from '../../data/cast';
import type { BuMood, Line } from '../../data/types';
import { BU_CANVAS, BU_TALL, paintBu } from '../../engine/bu';
import type { Shot } from '../data/film';

/** Seconds a picture takes to come out of the dark. */
const FADE = 0.7;
const DROPS = 130;

type FilmProps = {
    film: readonly Shot[];
    /** The name of the world, over the title. */
    place: string;
    title: string;
    calm: boolean;
    /** Waits: a window that is too small, for example. */
    held: boolean;
    meanings: boolean;
    say: (line: Line) => void;
    onShot: (shot: Shot) => void;
    onNoise: (name: string) => void;
    onDone: () => void;
};

const src = ({ picture }: Shot) => `/journey/${picture}.webp`;
const smooth = (k: number) => k * k * (3 - 2 * k);
const percent = (points: readonly (readonly [number, number])[]) =>
    `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join()})`;

export function Film({
    film,
    place,
    title,
    calm,
    held,
    meanings,
    say,
    onShot,
    onNoise,
    onDone,
}: FilmProps) {
    const t = useTranslations('journey.street');
    const [at, setAt] = useState(0);
    const [line, setLine] = useState<Line>();
    const [titled, setTitled] = useState(false);
    const shot = film[at];

    const root = useRef<HTMLDivElement>(null);
    const world = useRef<HTMLDivElement>(null);
    const bu = useRef<HTMLCanvasElement>(null);
    const rain = useRef<HTMLCanvasElement>(null);
    const clock = useRef({
        time: 0,
        all: 0,
        mood: 'idle' as BuMood | 'idle',
        since: 0,
    });

    function drawRain(time: number) {
        const canvas = rain.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const [w, h] = [canvas.clientWidth, canvas.clientHeight];
        if (canvas.width !== w || canvas.height !== h)
            Object.assign(canvas, { width: w, height: h });
        ctx.clearRect(0, 0, w, h);
        if (calm || !shot.rain) return;
        ctx.strokeStyle = '#dfe6ff';
        ctx.lineCap = 'round';
        // Harder and harder until half of the shot has passed.
        const hard =
            shot.rain * Math.min(1, 0.25 + (time / shot.seconds) * 1.5);
        for (let i = 0; i < DROPS * hard; i++) {
            const deep = ((i * 37) % 10) / 10;
            const speed = 1.1 + deep * 0.9;
            const fall = (clock.current.all * speed + i * 0.618) % 1.2;
            const x =
                ((i * 0.7548 +
                    Math.floor(clock.current.all * speed + i * 0.618) * 0.31) %
                    1) *
                1.1 *
                w;
            const y = (fall - 0.1) * h;
            const long = (0.035 + deep * 0.06) * h;
            ctx.globalAlpha = 0.16 + deep * 0.3;
            ctx.lineWidth = 1 + deep * 1.8;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - long * 0.12, y + long);
            ctx.stroke();
        }
    }

    /** Puts everything where it is at this moment of the shot. */
    function paint(time: number) {
        const k = calm ? 0.5 : smooth(Math.min(1, time / shot.seconds));
        const [from, to] = shot.move;
        const [x, y, near] = from.map(
            (value, i) => value + (to[i] - value) * k,
        );
        const layer = world.current;
        if (layer) {
            // The point [x, y] comes to the middle, but never so far that an edge shows.
            const spare = 50 - 50 / near;
            const keep = (value: number) =>
                Math.max(-spare, Math.min(spare, 50 - value));
            layer.style.transform = `scale(${near}) translate(${keep(x)}%, ${keep(y)}%)`;
            layer.style.opacity = String(Math.min(1, time / FADE));
            layer
                .querySelectorAll<HTMLElement>('[data-front]')
                .forEach((part) => {
                    part.style.transform = `scale(${1 + (calm ? 0 : 0.035 * k)})`;
                });
            layer
                .querySelectorAll<HTMLElement>('[data-lamp]')
                .forEach((lamp, i) => {
                    const flicker = calm
                        ? 0
                        : Math.sin(clock.current.all * 7 + i * 2) * 0.1 +
                          Math.sin(clock.current.all * 17 + i) * 0.06;
                    lamp.style.opacity = String(0.42 + flicker);
                });
            layer
                .querySelectorAll<HTMLElement>('[data-until]')
                .forEach((shade) => {
                    const left = Number(shade.dataset.until) - time;
                    shade.style.opacity = String(
                        Math.max(0, Math.min(0.93, 0.93 + left * 2)),
                    );
                });
        }
        const ctx = bu.current?.getContext('2d');
        if (ctx)
            paintBu(ctx, {
                mood: clock.current.mood,
                t: calm ? 0.6 : time - clock.current.since,
            });
        drawRain(time);
    }

    const step = useEffectEvent((dt: number) => {
        const now = clock.current;
        if (held) return;
        const before = now.time;
        now.time += dt;
        now.all += dt;
        const { time } = now;
        const due = ({ at }: { at: number }) => before < at && time >= at;
        for (const each of shot.lines.filter(due)) {
            setLine(each.line);
            say(each.line);
            now.mood = each.bu ?? 'idle';
            now.since = time;
        }
        for (const { name } of shot.noises.filter(due)) onNoise(name);
        if (shot.title && due({ at: shot.title })) {
            setTitled(true);
            setLine(undefined);
        }
        if (time >= shot.seconds) {
            if (at + 1 === film.length) {
                now.time = -Infinity;
                return onDone();
            }
            Object.assign(now, { time: 0, mood: 'idle', since: 0 });
            setLine(undefined);
            setAt(at + 1);
            onShot(film[at + 1]);
            return;
        }
        paint(time);
    });

    const first = useEffectEvent(() => onShot(film[0]));
    useEffect(() => {
        first();
        root.current?.focus();
        let frame = 0;
        let last = performance.now();
        const loop = (now: number) => {
            frame = requestAnimationFrame(loop);
            // A tab in the background goes on from where it was.
            step(Math.min(0.1, (now - last) / 1000));
            last = now;
        };
        frame = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(frame);
    }, []);

    const { x, y, height } = shot.bu;
    const tall = (height * 100 * BU_CANVAS.h) / BU_TALL;
    return (
        <div
            ref={root}
            tabIndex={-1}
            role="group"
            aria-label={t('film.label')}
            data-film={shot.picture}
            className="absolute inset-0 z-30 overflow-hidden bg-[#1c1236] outline-none"
        >
            <div
                ref={world}
                key={shot.picture}
                className="absolute top-1/2 left-1/2 aspect-video w-[max(100vw,133vh)] -translate-x-1/2 -translate-y-[54%] opacity-0"
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={src(shot)}
                    alt=""
                    className="absolute inset-0 size-full"
                />
                {shot.dark?.map(({ box: [left, top, w, h], until }) => (
                    <div
                        key={until}
                        data-until={until}
                        className="absolute bg-[#2a1b52]"
                        style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${w}%`,
                            height: `${h}%`,
                            opacity: 0.93,
                        }}
                    />
                ))}
                {shot.lamps.map(([left, top, r]) => (
                    <div
                        key={`${left} ${top}`}
                        data-lamp
                        className="absolute aspect-square -translate-1/2 mix-blend-screen"
                        style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${r * 2}%`,
                            background:
                                'radial-gradient(closest-side, #ffcf7a, transparent)',
                            opacity: 0.42,
                        }}
                    />
                ))}
                <canvas
                    ref={bu}
                    width={BU_CANVAS.w}
                    height={BU_CANVAS.h}
                    aria-hidden
                    className="absolute -translate-x-1/2"
                    style={{
                        left: `${x * 100}%`,
                        height: `${tall}%`,
                        top: `${y * 100 - (tall * BU_CANVAS.footY) / BU_CANVAS.h}%`,
                    }}
                />
                {shot.front.map(({ edge, from }) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        key={edge.join()}
                        data-front
                        src={src(shot)}
                        alt=""
                        className="absolute inset-0 size-full"
                        style={{
                            clipPath: percent(edge),
                            transformOrigin: `${from[0]}% ${from[1]}%`,
                        }}
                    />
                ))}
            </div>
            {film[at + 1] && (
                // Loaded early, so it is there in time.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src(film[at + 1])} alt="" className="hidden" />
            )}
            <canvas
                ref={rain}
                aria-hidden
                className="pointer-events-none absolute inset-0 size-full"
            />
            <div className="absolute inset-x-0 top-0 h-[7%] bg-[#1c1236]" />
            <div
                aria-live="polite"
                className="absolute inset-x-0 bottom-0 grid h-[19%] content-center justify-items-center bg-[#1c1236] px-6 text-center text-[#fff4e6]"
            >
                {line && line.who !== 'app' && (
                    <p
                        key={line.en}
                        className="animate-enter max-w-4xl text-2xl leading-snug font-bold text-balance"
                    >
                        <span className="mr-2 text-lg text-[#f2a3c0]">
                            {NAMES[line.who]}
                        </span>
                        {line.en}
                        {meanings && (
                            <span
                                lang="vi"
                                className="mt-1 block text-lg font-medium text-[#d9cbe8]"
                            >
                                {line.vi}
                            </span>
                        )}
                    </p>
                )}
            </div>
            {line?.who === 'app' && (
                <div
                    role="status"
                    className={`${plate} journey-pop absolute top-[14%] left-[5%] max-w-[min(28rem,38vw)] bg-white px-5 py-4 text-xl leading-snug text-balance text-[#351d2d] shadow-[0_6px_0_#351d2d] lg:text-2xl`}
                >
                    <p className="mb-1 text-base text-[#ba4374]">
                        {t('film.delivered')}
                    </p>
                    {line.en}
                    {meanings && (
                        <span
                            lang="vi"
                            className="mt-1 block text-lg font-medium"
                        >
                            {line.vi}
                        </span>
                    )}
                </div>
            )}
            {titled && (
                <h2 className="animate-enter absolute inset-0 grid content-center justify-items-center bg-[#1c1236]/65 text-center font-bold text-[#fff4e6]">
                    <span className="text-2xl">{place}</span>
                    <span className="text-7xl leading-tight">{title}</span>
                </h2>
            )}
            <button
                type="button"
                onClick={onDone}
                className={`${button} absolute top-[calc(7%+0.75rem)] right-4 bg-[#fff4e6] text-[15px] text-[#351d2d]`}
            >
                {t('film.skip')}
            </button>
        </div>
    );
}
