/** What the chapters of this world have in common while they run. */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../data/types';
import type { Point, Shot, StreetEvent } from '../../../street/chapter';
import { VIEW } from '../../../street/engine/view';
import { angle, wrap, type Spot } from '../../../street/logic/spot';
import { createWait } from '../../../street/play-boss/engine/part';
import type { Reason } from './words';

export type Keys = Input & { hold?: boolean };
export const STILL: Keys = {
    x: 0,
    z: 0,
    run: false,
    jump: false,
    use: false,
    hold: false,
};

export type Event =
    | StreetEvent
    /** The panels read the run again. */
    | { type: 'change' }
    | { type: 'right' }
    | { type: 'wrong' }
    /** It is dark for a moment. */
    | { type: 'blink' }
    /** The notebook opens at this page, or needs not any more. */
    | { type: 'help'; page?: number }
    | { type: 'built'; text: string; misses: number }
    /** What was only heard may be understood now. */
    | { type: 'meant'; line: Line }
    | { type: 'over' };
export type Emit = (event: Event) => void;

/** Lines, and what happens after them. */
export function createTeller(emit: Emit) {
    let talking = false;
    let then: (() => void) | undefined;
    const wait = createWait(() => talking);
    function done() {
        const next = then;
        then = undefined;
        next?.();
    }
    return {
        say(lines: readonly Line[], next?: () => void, from?: Point) {
            // What waited for other words happens now: nothing may get lost.
            if (then) done();
            then = next;
            const letters = lines.reduce((sum, { en }) => sum + en.length, 0);
            wait.for(3 + lines.length * 4 + letters * 0.16, 0.4);
            emit({ type: 'say', lines, from });
        },
        /** Nothing is said, but something comes next. */
        pause(seconds: number, next: () => void) {
            if (then) done();
            then = next;
            wait.for(seconds, seconds);
        },
        talks(on: boolean) {
            talking = on;
        },
        /** Something comes after these words. */
        get waits() {
            return wait.on && !!then;
        },
        get on() {
            return wait.on;
        },
        step(dt: number) {
            if (wait.step(dt)) done();
        },
    };
}

/** How long a reason stays on the screen. */
const READ = 11;
export function createReasons(emit: Emit) {
    let now: (Reason & { n: number }) | undefined;
    let left = 0;
    let n = 0;
    return {
        get now() {
            return now;
        },
        show(reason: Reason) {
            now = { ...reason, n: ++n };
            left = READ;
            emit({ type: reason.right ? 'right' : 'wrong' });
        },
        clear() {
            now = undefined;
        },
        step(dt: number) {
            if (!now) return;
            left -= dt;
            if (left <= 0) now = undefined;
        },
    };
}

/** Looks at a spot as the game does, from `far` metres. */
export function lookFrom(
    at: Point,
    far: number,
    pitch = VIEW.pitch,
    yaw = VIEW.yaw,
): Shot {
    const flat = Math.cos(pitch) * far;
    return {
        still: {
            from: {
                x: at.x + Math.sin(yaw) * flat,
                y: at.y + Math.sin(pitch) * far,
                z: at.z + Math.cos(yaw) * flat,
            },
            at,
        },
    };
}

/** Bu turns to a spot, standing still. */
export function faceTo(you: Spot & { face: number }, to: Spot, dt: number) {
    you.face += wrap(angle(you, to) - you.face) * (1 - Math.exp(-8 * dt));
}

/** Bu steps to the side of somebody, so you see both faces, and looks at them. */
export function stepBeside(
    you: Spot & { face: number },
    who: Spot,
    dt: number,
    side = -1,
) {
    const k = 1 - Math.exp(-5 * dt);
    you.x += (who.x + side * 0.95 - you.x) * k;
    you.z += (who.z + 0.5 - you.z) * k;
    faceTo(you, who, dt);
}

/** You cannot walk through somebody who stands there. */
export const bodies = (
    who: Iterable<(Spot & { pace: number }) | undefined>,
): Box[] =>
    [...who].flatMap((each): Box[] =>
        each && each.pace < 0.1
            ? [[each.x - 0.22, each.x + 0.22, each.z - 0.2, each.z + 0.2, 1.4]]
            : [],
    );

/** From 0 to 1 while `time` goes from `from` to `to`, and soft at both ends. */
export function glide(time: number, from: number, to: number) {
    const part = Math.max(0, Math.min(1, (time - from) / (to - from)));
    return part * part * (3 - 2 * part);
}
/** A spot on a way with corners, where `part` of it is done, and where you look there. */
export function along(way: readonly Spot[], part: number) {
    const sides = way
        .slice(1)
        .map((to, i) => Math.hypot(to.x - way[i].x, to.z - way[i].z));
    let left =
        sides.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, part));
    for (let i = 0; i < sides.length; i++) {
        const [from, to] = [way[i], way[i + 1]];
        if (left <= sides[i] || i === sides.length - 1) {
            const k = sides[i] ? Math.min(1, left / sides[i]) : 1;
            return {
                x: from.x + (to.x - from.x) * k,
                z: from.z + (to.z - from.z) * k,
                face: Math.atan2(to.x - from.x, to.z - from.z),
            };
        }
        left -= sides[i];
    }
    return { ...way[0], face: 0 };
}
