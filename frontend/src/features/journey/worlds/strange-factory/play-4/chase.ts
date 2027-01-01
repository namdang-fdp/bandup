/** The chase: you run on the spot, and the hall runs by. Five lanes, boxes, and four calls. */
import type { Input } from '@/features/town/engine/player';
import { calls, type Lane } from './data';
import { LANES, RUN_Z } from './map';

/** Metres a second that the hall runs by, by what the belt under you does. */
export const SPEED = { with: 8.5, still: 5.5, against: 3.4 } as const;
export type Roll = keyof typeof SPEED;
/** And how fast that belt itself moves ahead. */
const ROLLS = { with: 4, still: 0, against: -4 } as const;
/** Seconds between a call and what it is about: the first one comes slowly. */
export const TIME = [9, 7.5, 7, 7] as const;
/** So fast do things come towards you, in metres a second. */
const COMES = 6.5;
const REST = 3.4;
const DIZZY = 1.5;
/** Metres between you and the printer. */
const GAP = { start: 9, least: 5.5, most: 14, last: 3.2 };
const BOX = { every: 2.6, far: 24 };
/** How wide the third dimension of a box is, when you pass it. */
const HIT = 0.55;
const HIGH = 0.34;

export type Crate = { id: number; lane: Lane; away: number; hit: boolean };
export type Phase = 'runs' | 'call' | 'caught' | 'over';
export type ChaseHears = {
    calls: (i: number) => void;
    passes: (i: number, right: boolean) => void;
    hits: () => void;
    coughs: () => void;
    hops: () => void;
    over: () => void;
};

/** What the three belts do while call `i` is in the air. */
function rollsAt(i: number): readonly [Roll, Roll, Roll] {
    if (i === 1) return ['still', 'against', 'with'];
    if (i === 2) return ['with', 'with', 'against'];
    if (i === 0) return ['against', 'with', 'with'];
    return ['with', 'against', 'with'];
}

export function createChase(
    from: number,
    hears: ChaseHears,
    random: () => number,
) {
    let call = from;
    let phase: Phase = 'runs';
    let lane: Lane = 2;
    let x = LANES[2];
    let left = REST;
    let gap = GAP.start;
    let dizzy = 0;
    let before = 0;
    let next = 1.2;
    let count = 0;
    let crates: Crate[] = [];
    /** Boxes on all three belts: you would like to step off. */
    let row = false;
    /** How far each belt has rolled by, and the hall. */
    const went = [0, 0, 0];
    let hall = 0;
    let speed: number = SPEED.with;
    let cough = 0;
    /** What came of the last call, for a moment. */
    let passed: { i: number; right: boolean; time: number } | undefined;
    let calm = false;

    const rolls = () => rollsAt(Math.min(call, 3));
    const under = (): Roll =>
        lane === 0 || lane === 4 ? 'still' : rolls()[lane - 1];
    const time = () => TIME[call] * (calm ? 1.8 : 1);

    function stumble(by: number) {
        dizzy = DIZZY;
        gap = Math.min(GAP.most, gap + by);
    }
    function arrive() {
        const right = calls[call].safe.includes(lane);
        passed = { i: call, right, time: 0 };
        hears.passes(call, right);
        if (!right) {
            stumble(3);
            phase = 'runs';
            left = REST;
            return;
        }
        call++;
        gap = Math.max(GAP.least, gap - 1.5);
        phase = call === calls.length ? 'caught' : 'runs';
        left = phase === 'caught' ? 3 : REST;
        if (phase === 'caught') crates = [];
    }
    function spawn(dt: number) {
        if (
            phase === 'call' &&
            call === 3 &&
            !row &&
            left < BOX.far / (COMES + 1)
        ) {
            row = true;
            for (const at of [1, 2, 3] as const)
                crates.push({
                    id: count++,
                    lane: at,
                    away: BOX.far,
                    hit: false,
                });
        }
        next -= dt;
        if (next > 0 || phase === 'caught') return;
        next = BOX.every * (0.8 + random() * 0.5);
        // No box where a call sends you at that moment
        if (phase === 'call' && left < BOX.far / COMES + 1.5) return;
        const at = (1 + Math.floor(random() * 3)) as Lane;
        crates.push({ id: count++, lane: at, away: BOX.far, hit: false });
    }

    return {
        get phase() {
            return phase;
        },
        get call() {
            return call;
        },
        get lane() {
            return lane;
        },
        get x() {
            return x;
        },
        get gap() {
            return gap;
        },
        get speed() {
            return speed;
        },
        get dizzy() {
            return dizzy;
        },
        get crates(): readonly Crate[] {
            return crates;
        },
        get went(): readonly number[] {
            return went;
        },
        get hall() {
            return hall;
        },
        get rolls() {
            return rolls();
        },
        get coughs() {
            return cough > 0;
        },
        get passed() {
            return passed;
        },
        /** How much time there is for a call, from 1 to 0. */
        get left() {
            return phase === 'call' ? left / time() : undefined;
        },
        /** Where that is which the call is about: it comes nearer, and passes. */
        get thing(): { i: number; z: number } | undefined {
            if (phase === 'call') return { i: call, z: RUN_Z - left * COMES };
            if (passed && passed.time < 2)
                return { i: passed.i, z: RUN_Z + passed.time * COMES };
        },
        slow(on: boolean) {
            calm = on;
        },
        /** `air` is how high you are. */
        step(keys: Input, air: number, dt: number) {
            if (phase === 'over') return;
            dizzy = Math.max(0, dizzy - dt);
            cough = Math.max(0, cough - dt);
            if (passed) passed.time += dt;
            // One press, one lane
            if (keys.x && keys.x !== before && dizzy < DIZZY - 0.4) {
                lane = Math.max(0, Math.min(4, lane + keys.x)) as Lane;
                hears.hops();
            }
            before = keys.x;
            x += (LANES[lane] - x) * Math.min(1, dt * 9);
            const wanted = SPEED[under()] * (dizzy ? 0.35 : 1);
            speed += (wanted - speed) * Math.min(1, dt * 5);
            hall += speed * dt;
            rolls().forEach((roll, i) => {
                went[i] += (speed - ROLLS[roll]) * dt;
            });
            gap += { with: -0.45, still: 0.35, against: 0.8 }[under()] * dt;
            gap = Math.max(phase === 'caught' ? GAP.last : GAP.least, gap);
            if (phase === 'caught') gap += (GAP.last - gap) * Math.min(1, dt);
            if (gap >= GAP.most) {
                gap = GAP.start + 1;
                cough = 2;
                hears.coughs();
            }
            spawn(dt);
            crates = crates.filter((crate) => {
                const was = crate.away;
                crate.away -= (COMES + 1) * dt;
                const passes = was > -HIT && crate.away <= HIT && !crate.hit;
                if (passes && crate.lane === lane && air < HIGH) {
                    crate.hit = true;
                    stumble(1.5);
                    hears.hits();
                }
                return crate.away > -8;
            });
            left -= dt;
            if (left > 0) return;
            if (phase === 'runs') {
                phase = 'call';
                row = false;
                left = time();
                passed = undefined;
                hears.calls(call);
            } else if (phase === 'call') arrive();
            else if (phase === 'caught') {
                phase = 'over';
                hears.over();
            }
        },
    };
}
export type Chase = ReturnType<typeof createChase>;
