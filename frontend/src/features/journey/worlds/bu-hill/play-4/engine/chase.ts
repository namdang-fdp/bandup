/** The run after the cart. Bu runs by itself down a street without an end; you choose the lane. Knows nothing of drawing. */
import { ease } from '@/features/town/engine/player';
import {
    forks,
    road,
    type Fork,
    type ForkId,
    type RoadId,
    type RoadQuestion,
} from '../data/talk';
import { ROUTE } from '../logic/game';

export const LANE = 2.3;
/** One piece of street: flat, then steps down. */
export const PIECE = { long: 30, flat: 24, drop: 1.5 } as const;
/** Metres to read why, and then from the question to the towels or the fork. */
const REST = 21;
const LEAD = 36;
/** Where on a piece of street each may stand: not on the steps, but for the one that wants them. */
const SPOTS = {
    road: [3, 21],
    F1: [8, 18],
    F2: [25, 25.5],
    F3: [8, 18],
} as const;
const SPEED = { slow: 3.4, run: 4.7 };
const MIDDLE = 1.75;
/** The first place from `s` on that is between `low` and `high` of a piece. */
function fit(s: number, [low, high]: readonly [number, number]) {
    const into = s % PIECE.long;
    if (into < low) return s - into + low;
    return into <= high ? s : s - into + PIECE.long + low;
}
export const heightAt = (s: number) => {
    const n = Math.floor(s / PIECE.long);
    const into = s - n * PIECE.long;
    const steps = Math.max(0, into - PIECE.flat) / (PIECE.long - PIECE.flat);
    return -(n + steps) * PIECE.drop;
};
export type Item =
    | {
          kind: 'road';
          at: number;
          own: RoadQuestion;
          /** Which answer hangs over which lane. */ order: readonly number[];
      }
    | { kind: 'fork'; at: number; own: Fork };
export type Passed = {
    id: RoadId | ForkId;
    right: boolean;
    said?: string;
    because: string;
};

const SHUFFLES = [
    [1, 0, 2],
    [2, 1, 0],
    [0, 2, 1],
    [1, 2, 0],
    [2, 0, 1],
    [0, 1, 2],
] as const;

export function createChase(
    {
        way,
        missed,
    }: { way: number; missed: Partial<Record<RoadId | ForkId, number>> },
    {
        begins,
        passes,
        over,
    }: {
        begins: (item: Item) => void;
        passes: (result: Passed) => void;
        over: () => void;
    },
) {
    let index = way;
    let tries = 0;
    /** Metres run, and how far to the side. */
    let s = 0;
    let x = 0;
    let speed = 0;
    let gap = 11;
    let timed = true;
    let item: Item | undefined;
    /** A towel hangs over your ears. */
    let covered = 0;
    /** In a dead end: first you stop, then you run back. */
    let stuck: number | undefined;
    let ended = false;

    /** What comes next, and from where on it is asked. What you passed stays until then. */
    let coming: { item: Item; from: number } | undefined;
    let asks = false;
    function next(rest: number) {
        asks = false;
        const id = ROUTE[index];
        if (!id) {
            ended = true;
            return over();
        }
        const fork = forks.find((each) => each.id === id);
        const at = fit(s + rest + LEAD, fork ? SPOTS[fork.id] : SPOTS.road);
        coming = {
            from: at - LEAD,
            item: fork
                ? { kind: 'fork', at, own: fork }
                : {
                      kind: 'road',
                      at,
                      own: road.find((each) => each.id === id)!,
                      order: SHUFFLES[(index * 2 + tries) % SHUFFLES.length],
                  },
        };
    }
    const lane = () => Math.max(0, Math.min(2, Math.round(x / LANE) + 1));
    const side = () => (x < 0 ? ('left' as const) : ('right' as const));

    function arrive() {
        const own = item!;
        const id = ROUTE[index];
        if (own.kind === 'road') {
            const answer = own.order[lane()];
            const right = answer === 0;
            const { text, because } = own.own.answers[answer];
            passes({ id, right, said: text, because });
            if (right) {
                index += 1;
                tries = 0;
                gap = Math.max(6.5, gap - 1.4);
            } else {
                missed[id] = (missed[id] ?? 0) + 1;
                tries += 1;
                covered = 1;
                gap = Math.min(15, gap + 2.5);
            }
            return next(REST);
        }
        const right = side() === own.own.right;
        passes({ id, right, because: right ? own.own.because : own.own.wrong });
        if (right) {
            index += 1;
            tries = 0;
            gap = 10;
            return next(REST);
        }
        missed[id] = (missed[id] ?? 0) + 1;
        tries += 1;
        stuck = 0;
    }

    return {
        get s() {
            return s;
        },
        get x() {
            return x;
        },
        get speed() {
            return speed;
        },
        get gap() {
            return gap;
        },
        get item() {
            return item;
        },
        /** The question is out, and not answered. */
        get asks() {
            return asks;
        },
        get index() {
            return index;
        },
        get lane() {
            return asks && item?.kind === 'fork'
                ? side() === 'left'
                    ? 0
                    : 2
                : lane();
        },
        get covered() {
            return covered > 0;
        },
        get stuck() {
            return stuck;
        },
        /** After two misses the right towel is shown. */
        get helps() {
            return tries >= 2;
        },
        time(on: boolean) {
            timed = on;
        },
        begin: () => next(4),
        step(turn: number, dt: number) {
            if (ended) {
                speed += (2 - speed) * ease(2, dt);
                s += speed * dt;
                return;
            }
            covered = Math.max(0, covered - dt);
            if (stuck !== undefined) {
                stuck += dt;
                // You run back until you can choose again.
                speed = stuck < 1.3 ? 0 : -6.5;
                s += speed * dt;
                if (stuck > 1.3 && s < item!.at - 17) {
                    stuck = undefined;
                    // Once more, from here
                    begins(item!);
                }
                return;
            }
            const wanted =
                (index === 0 || !timed ? SPEED.slow : SPEED.run) *
                (covered > 0 ? 0.45 : 1);
            speed += (wanted - speed) * ease(5, dt);
            s += speed * dt;
            x = Math.max(
                -LANE - 0.5,
                Math.min(LANE + 0.5, x + turn * 5.2 * dt),
            );
            // To the middle of a lane, if nobody steers
            if (!turn && !(asks && item?.kind === 'fork'))
                x += ((lane() - 1) * LANE - x) * ease(4, dt);
            // Something stands in the middle of a fork.
            if (asks && item?.kind === 'fork' && s > item.at - 9) {
                const to = x < 0 ? Math.min(x, -MIDDLE) : Math.max(x, MIDDLE);
                x += (to - x) * ease(7, dt);
            }
            if (coming && s >= coming.from) {
                item = coming.item;
                coming = undefined;
                asks = true;
                begins(item);
            }
            if (asks && s >= item!.at) arrive();
        },
    };
}
export type Chase = ReturnType<typeof createChase>;
