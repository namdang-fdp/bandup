/** Bolt on his round: he works with his back to you, his lamp flickers, he looks around, and goes on. */
import type { Box } from '@/features/town/engine/walk';
import {
    person,
    stand,
    turnTo,
    walkTo,
    type Person,
} from '../../../street/engine/person';
import { angle, away, wrap, type Spot } from '../../../street/logic/spot';
import { COVER, POSTS, type PostId } from './map';

/** Seconds. The time with his back to you is between the two. */
export const TIMES = { work: [4, 6], warn: 1, sweep: 2, mutter: 1.6 } as const;
/** With "no clock": he has more to do. */
const SLOW = 2;
export const LIGHT = { half: 0.3, sweep: 11, walk: 4.2, work: 2.6 };
/** How far to each side he looks. */
const WIDE = 1;
const SPEED = 3.1;

export type Phase = 'work' | 'warn' | 'sweep' | 'mutter' | 'go' | 'off';

/** Whether a low box stands between two spots. */
export function blocked([x0, x1, z0, z1]: Box, a: Spot, b: Spot) {
    let [enter, leave] = [0, 1];
    for (const [p, q, low, high] of [
        [a.x, b.x, x0, x1],
        [a.z, b.z, z0, z1],
    ]) {
        const by = q - p || 1e-9;
        const [u, v] = [(low - p) / by, (high - p) / by];
        enter = Math.max(enter, Math.min(u, v));
        leave = Math.min(leave, Math.max(u, v));
    }
    return enter < leave;
}

export function createGuard(
    hears: {
        mutters: (to: PostId) => void;
        arrives: (at: PostId) => void;
        warns: () => void;
    },
    random: () => number,
) {
    const bolt: Person = person({ ...POSTS.paint, face: POSTS.paint.work });
    let phase: Phase = 'off';
    let at: PostId = 'paint';
    let next: PostId = 'paint';
    let left = 0;
    const round: PostId[] = [];
    let slow = false;
    /** Another order on every round, and never the same place twice. */
    function choose(): PostId {
        if (!round.length) {
            const all: PostId[] = ['paint', 'stairs', 'lights'];
            while (all.length)
                round.push(...all.splice(Math.floor(random() * all.length), 1));
            if (round[0] === at) round.push(round.shift()!);
        }
        return round.shift()!;
    }
    const work = () =>
        (TIMES.work[0] + random() * (TIMES.work[1] - TIMES.work[0])) *
        (slow ? SLOW : 1);
    function enter(to: Phase) {
        phase = to;
        if (to === 'work') left = work();
        else if (to !== 'go' && to !== 'off') left = TIMES[to];
    }
    return {
        bolt,
        get phase() {
            return phase;
        },
        get at() {
            return at;
        },
        get next() {
            return next;
        },
        start() {
            if (phase === 'off') enter('work');
        },
        /** He has something else to do. */
        off(post: PostId) {
            phase = 'off';
            at = post;
            Object.assign(bolt, POSTS[post], {
                face: POSTS[post].work,
                pace: 0,
            });
        },
        /** He comes to have a word with you. Afterwards he goes on to his next place. */
        approach(spot: Spot, dt: number) {
            phase = 'go';
            const side = bolt.x < spot.x ? -1 : 1;
            const to = { x: spot.x + side * 1.5, z: spot.z + 0.5 };
            if (walkTo(bolt, to, 6, dt))
                turnTo(bolt, angle(bolt, spot), 12, dt);
        },
        slow(on: boolean) {
            slow = on;
        },
        get light() {
            const far =
                phase === 'sweep'
                    ? LIGHT.sweep
                    : phase === 'go'
                      ? LIGHT.walk
                      : // It flickers before he turns around
                        phase === 'warn' && Math.floor(left * 9) % 2
                        ? 0
                        : LIGHT.work;
            return { far, half: LIGHT.half };
        },
        sees(spot: Spot) {
            const { far, half } = this.light;
            if (phase === 'off' || phase === 'work' || phase === 'warn')
                return false;
            if (phase === 'mutter') return false;
            return (
                away(bolt, spot) < far &&
                Math.abs(wrap(angle(bolt, spot) - bolt.face)) < half &&
                !COVER.some((box) => blocked(box, bolt, spot))
            );
        },
        step(dt: number) {
            if (phase === 'off') return stand(bolt, dt);
            const post = POSTS[at];
            if (phase === 'go') {
                if (!walkTo(bolt, POSTS[next], SPEED, dt)) return;
                at = next;
                hears.arrives(at);
                return enter('work');
            }
            stand(bolt, dt);
            left -= dt;
            if (phase === 'sweep') {
                const k = 1 - Math.max(0, left) / TIMES.sweep;
                turnTo(bolt, post.hall + Math.cos(k * Math.PI) * WIDE, 14, dt);
            } else turnTo(bolt, post.work, 7, dt);
            if (left > 0) return;
            if (phase === 'work') {
                enter('warn');
                hears.warns();
            } else if (phase === 'warn') enter('sweep');
            else if (phase === 'sweep') {
                next = choose();
                enter('mutter');
                hears.mutters(next);
            } else enter('go');
        },
    };
}
export type Guard = ReturnType<typeof createGuard>;
