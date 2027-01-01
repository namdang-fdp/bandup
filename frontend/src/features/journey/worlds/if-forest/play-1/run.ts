/** Chapter 1, frame by frame: the rules in the tunnel, three gates, three promises, and the stones. */
import type { Line } from '../../../data/types';
import type { Run, Target } from '../../../street/chapter';
import { person, turnTo, walkTo } from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import { angle, away, within, type Spot } from '../../../street/logic/spot';
import { createHand, STILL, type Event, type Keys } from '../kit/hand';
import { bu } from '../kit/lines';
import { BOARD, LEDGE, STEPS, STUMP } from '../place/gate';
import { SKIES } from '../place/skies';
import {
    BEES,
    BRANCH,
    BRIDGE,
    CAVE,
    LANES,
    ROWS,
    STONES,
    TENT,
    type LaneId,
} from '../place/spots';
import { FLOOD, FLOODED, SAFE, store, type Game } from './game';
import { map, START } from './map';
import {
    asks,
    ASKS,
    calls,
    goals,
    ORDER,
    quest,
    RULES,
    said,
    SIGNS,
    why,
} from './talk';

type Near = Target & { kind: 'lam' | 'board' | 'stump' | 'duy' };

export const LAM = { x: 10.6, z: -1.7, face: 0.1 };
export const DUY = { x: 56.6, z: -36.6, face: 0.3 };
export const PIP = { x: BRANCH.x, z: -15.6, face: 0 };
const PIP_ASIDE = { x: 58.6, z: -18, face: -0.6 };
/** Here the dark begins, and here the vines wait. */
const DARK = 19.6;
const VINES = 28.6;
const MEETS: Spot = { x: BRANCH.x, z: -14.2 };
const BANK: Spot = { x: BRANCH.x, z: -20.5 };
const FAR: Spot = { x: BRANCH.x, z: -28.9 };
/** Seconds you have to stand still. */
const CALM = 2;
/** Seconds at one place before Ms. Lam reads its rule aloud. */
const STUCK = 30;
const HOP = 0.55;

export const stoneAt = (row: number, stone: number): Spot => ({
    x: STONES[stone],
    z: ROWS[row],
});
/** Where you go on after a reload. */
function resume(game: Game) {
    if (game.row > 3) return { ...FAR, z: -30, face: Math.PI };
    if (game.built > 2) return { ...BANK, face: Math.PI };
    if (game.built > 1) return { x: BRANCH.x, z: -18, face: Math.PI };
    if (game.bees) return { x: 51, z: -10, face: Math.PI / 2 };
    if (game.gate) return { x: 36, z: -7, face: Math.PI };
    if (game.out) return { x: 35, z: 0, face: Math.PI / 2 };
    if (game.cave > 1) return { x: 27.2, z: 0, face: Math.PI / 2 };
    if (game.cave) return { x: 21, z: 0, face: Math.PI / 2 };
    return game.read ? { x: 14.4, z: 0, face: Math.PI / 2 } : START;
}

type Jump = { from: Spot; to: Spot; left: number; then: () => void };

export function createRun(start: Game, emit: (event: Event) => void) {
    const hand = createHand(start, store.save, emit);
    const at = resume(start);
    const game = () => hand.game;
    /** The board is open in front of you. */
    let reading = false;
    /** Bu has put the torch on at the way in. */
    let went = start.cave > 0;
    let stuck = 0;
    /** How often Ms. Lam has read this rule: the second time with its meaning. */
    let told = 0;
    let quiet = 0;
    /** How many times the vines are around you, and how long you have stood still. */
    let wraps = 0;
    let still = 0;
    let poured = 9;
    let asked = false;
    /** From stone to stone. `armed` after you have let go of the keys. */
    let crossing = false;
    let called = false;
    let armed = false;
    let jump: Jump | undefined;
    let swims = 0;
    let water = 0;
    /** The stone you have just stepped on, when it does not hold. */
    let bad: { row: number; stone: number; since: number } | undefined;
    let grown = start.built ? 1 : 0;
    let since = 9;
    const lam = person(LAM);
    const duy = person(DUY);
    const pip = person(start.built > 1 ? PIP_ASIDE : PIP);

    const walk = createWalker<Near>(map, emit, {
        at,
        solids: () => [
            ...(game().read ? [] : [[15.2, 15.4, -2.5, 2.5, 1] as const]),
            ...(game().cave < 1
                ? [[DARK + 0.3, DARK + 0.5, -2.5, 2.5, 2] as const]
                : []),
            ...(closed() ? [[24, 24.2, -2.5, 2.5, 1] as const] : []),
            ...(game().built > 0
                ? []
                : [[BRANCH.x - 1, BRANCH.x + 1, -14.4, -14.1, 1] as const]),
            ...(game().built > 1
                ? []
                : [[BRANCH.x - 1, BRANCH.x + 1, -15.2, -15, 1] as const]),
        ],
        *targets() {
            const { met, read, bees, built, row, duy: known } = game();
            if (hand.asking || reading || hand.waits) return;
            if (!met)
                yield {
                    kind: 'lam',
                    x: LAM.x - 0.9,
                    z: LAM.z + 0.5,
                    y: 1.5,
                    word: 'talk',
                    tells: true,
                };
            else if (!read || walk.you.x < 15)
                yield {
                    kind: 'board',
                    x: BOARD.x,
                    z: BOARD.z + 0.7,
                    y: 1.9,
                    word: { en: 'Read', vi: 'Đọc' },
                    tells: true,
                };
            if (bees && !built)
                yield {
                    kind: 'stump',
                    x: STUMP.x + 0.6,
                    z: STUMP.z + 0.7,
                    y: 1.3,
                    word: 'talk',
                    tells: true,
                };
            if (row > 3 && !known)
                yield {
                    kind: 'duy',
                    x: DUY.x + 0.9,
                    z: DUY.z + 0.5,
                    y: 1.6,
                    word: 'talk',
                    tells: true,
                };
        },
        act({ kind }) {
            if (kind === 'lam') {
                hand.say(said.hello);
                hand.then(() => hand.change({ met: true }));
            }
            if (kind === 'board') {
                reading = true;
                emit({ type: 'changed' });
            }
            if (kind === 'stump') ask();
            if (kind === 'duy') {
                hand.say(said.camp);
                hand.then(() => hand.change({ duy: true }));
            }
        },
    });
    const { you } = walk;
    you.face = at.face;

    /** Light on the mushrooms, and the steps are gone. */
    function closed(): boolean {
        return game().cave < 2 && walk.torch;
    }
    const inCave = () => within([CAVE[0], CAVE[1], -3, 3], you);
    const solved = (id: string, text = why[id as 'whistle']) => {
        hand.mark(id, true, text);
        stuck = 0;
        told = 0;
        quiet = 0;
    };
    const wrong = (id: string, text: (typeof why)['dark']) =>
        hand.mark(id, false, text);

    /* In the tunnel */

    function tunnel(keys: Keys, dt: number) {
        const { cave } = game();
        quiet = Math.max(0, quiet - dt);
        if (!went && you.x > CAVE[0] + 0.6) {
            went = true;
            if (!walk.torch) walk.toggleTorch();
            hand.effect('light', you);
            emit({ type: 'changed' });
        }
        if (!inCave()) return walk.step(keys, dt);
        stuck += dt;
        if (stuck > STUCK && cave < 3) {
            stuck = 0;
            told++;
            radio(rule(ORDER[cave]));
        }
        if (cave === 0) {
            walk.step(keys, dt);
            if (you.x > DARK && quiet === 0) {
                quiet = 9;
                hand.hint(why.dark);
            }
            return;
        }
        if (cave === 1) {
            walk.step(keys, dt);
            if (closed() && you.x > STEPS.x - 0.35) {
                // Down you go, softly
                walk.put({ x: STEPS.x - 1.1, z: you.z }, Math.PI / 2);
                hand.effect('slide', you);
                emit({ type: 'shock' });
                if (quiet === 0) wrong('mushrooms', why.closed);
                quiet = 2.5;
            }
            if (you.x > 26.6) {
                hand.change({ cave: 2 });
                solved('mushrooms');
            }
            return;
        }
        if (cave === 2 && you.x > VINES && !wraps) {
            wraps = 1;
            still = 0;
            // You have just walked in: that is not pulling yet.
            armed = false;
            hand.effect('vine', you);
            emit({ type: 'shock' });
            emit({ type: 'changed' });
        }
        if (!wraps) return walk.step(keys, dt);
        const pulls = !!(keys.x || keys.z || keys.jump);
        if (!pulls) armed = true;
        still = pulls ? 0 : still + dt;
        if (pulls && armed && quiet === 0) {
            quiet = 0.7;
            wraps = Math.min(4, wraps + 1);
            hand.effect('vine', you);
            wrong('vines', why.pulled);
        }
        walk.step(STILL, dt);
        if (still < CALM) return;
        wraps = 0;
        hand.change({ cave: 3 });
        hand.effect('free', you);
        solved('vines');
    }
    const rule = (id: (typeof ORDER)[number]): Line => ({
        who: 'lam',
        ...RULES[id],
    });
    /** Ms. Lam, out of the small orange box. */
    function radio(...lines: Line[]) {
        hand.effect('radio', you);
        hand.say(lines);
    }

    /* Three gates, and the bees */

    const inLane = (id: LaneId, deep: number) =>
        within(LANES[id], you) && you.z < LANES[id][3] - deep;
    function back(to: Spot, face: number) {
        emit({ type: 'cut' });
        walk.put(to, face);
    }
    function gates(keys: Keys, dt: number) {
        walk.step(keys, dt);
        if (inLane('middle', 0.9)) {
            poured = 0;
            hand.effect('pour', you);
            emit({ type: 'shock' });
            walk.put({ x: 39.5, z: -3 }, 0);
            wrong('gates', why.middle);
            hand.say([said.wet]);
        }
        if (inLane('right', 1.9)) {
            back({ x: 39.5, z: 1.6 }, Math.PI);
            wrong('gates', why.right);
        }
        if (inLane('left', 1.6)) {
            hand.change({ gate: true });
            solved('gates', why.left);
            radio(said.bees);
        }
    }
    function bees(keys: Keys, dt: number) {
        walk.step(keys, dt);
        if (!within(BEES, you)) return;
        if (you.x > 49.2) {
            hand.change({ bees: true });
            solved('bees', why.walked);
            return;
        }
        if (you.x > 37.4 && keys.run && you.speed > 3) {
            hand.effect('bees', you);
            emit({ type: 'shock' });
            back({ x: 36, z: -6.8 }, Math.PI);
            wrong('bees', why.ran);
        }
    }

    /* Three promises */

    function ask() {
        const n = game().built;
        const id = ASKS[n];
        if (!n) hand.hint(why.listens);
        asked = true;
        hand.ask(asks[id], {
            first: n === 0,
            right() {
                asked = false;
                since = 0;
                hand.change({ built: n + 1 });
                if (id === 'branch') {
                    grown = 0;
                    hand.effect('creak', STUMP);
                }
                if (id === 'pip') hand.effect('munch', pip);
                if (id === 'lam') hand.effect('gate', you);
            },
        });
    }
    function stream(keys: Keys, dt: number) {
        const { built } = game();
        since += dt;
        grown = built ? Math.min(1, grown + dt / 1.4) : 0;
        if (built === 1 && !asked && away(you, MEETS) < 1) ask();
        if (built === 2) {
            walkTo(pip, PIP_ASIDE, 2.4, dt);
            if (away(pip, PIP_ASIDE) < 0.1) turnTo(pip, angle(pip, you), 6, dt);
            if (!asked && you.z < -19.2) {
                asked = true;
                radio(said.asks);
                hand.then(ask);
            }
        }
        if (asked) return walk.wait(dt);
        if (built === 3) return stones(keys, dt);
        walk.step(keys, dt);
    }

    /* From stone to stone */

    const stand = () =>
        game().row ? stoneAt(game().row - 1, SAFE[game().row - 1]) : BANK;
    function hop(to: Spot, then: () => void) {
        jump = { from: { x: you.x, z: you.z }, to, left: HOP, then };
        you.face = angle(you, to);
        hand.effect('hop', you);
    }
    function call() {
        called = true;
        armed = false;
        radio(calls[game().row]);
    }
    function stones(keys: Keys, dt: number) {
        walk.wait(dt);
        you.speed = 0;
        you.pace = 0;
        if (jump) {
            jump.left -= dt;
            const k = 1 - Math.max(0, jump.left) / HOP;
            you.x = jump.from.x + (jump.to.x - jump.from.x) * k;
            you.z = jump.from.z + (jump.to.z - jump.from.z) * k;
            you.air = Math.sin(k * Math.PI) * 0.7;
            if (jump.left > 0) return;
            you.air = 0;
            const { then } = jump;
            jump = undefined;
            then();
            return;
        }
        if (bad) bad.since += dt;
        if (swims > 0) {
            // Down the stream, and back to the bank
            swims -= dt;
            you.y = -0.35;
            you.x += dt * 0.9;
            you.face += dt * 5;
            if (swims > 0) return;
            you.y = 0;
            bad = undefined;
            walk.put(stand(), Math.PI);
            hand.effect('splash', you);
            call();
            return;
        }
        if (!crossing) {
            // The water has gone down a little; now she can see the stones.
            if (since < 2 || hand.talks) return;
            crossing = true;
            walk.put(stand(), Math.PI);
            emit({ type: 'changed' });
            call();
            return;
        }
        if (hand.timed && called && !hand.talks) water += dt / FLOOD;
        if (water >= 1) {
            water = 0;
            hand.effect('gate', you);
            hand.hint(why.drained);
        }
        const wants =
            keys.x < 0 ? 0 : keys.x > 0 ? 2 : keys.z < 0 ? 1 : undefined;
        if (wants === undefined) {
            armed = true;
            return;
        }
        if (!armed) return;
        armed = false;
        step(wants);
    }
    function step(stone: number) {
        const { row } = game();
        if (row === FLOODED.row && stone === FLOODED.stone) {
            hand.hint(why.flooded);
            return;
        }
        hop(stoneAt(row, stone), () => {
            if (stone === SAFE[row]) {
                hand.change({ row: row + 1 });
                solved(`row ${row}`, why.row[row]);
                if (row < 2) return call();
                hop(FAR, () => {
                    crossing = false;
                    hand.change({ row: 4 });
                    walk.put(FAR, Math.PI);
                });
                return;
            }
            bad = { row, stone, since: 0 };
            hand.effect(row === 2 ? 'mud' : 'roll', you);
            hand.effect('splash', you);
            emit({ type: 'shock' });
            wrong(`row ${row}`, why.fell[row]);
            swims = 1.3;
        });
    }

    /* On the other side */

    function camp(keys: Keys, dt: number) {
        walk.step(keys, dt);
        if (!game().duy || game().end || hand.waits) return;
        if (away(you, { x: 64.5, z: -43 }) < 1.5) {
            hand.say([said.bridge]);
            hand.then(() => {
                hand.change({ end: true });
                emit({ type: 'over' });
            });
        }
    }

    const hidden = (line: Line) => {
        const { cave, bees: past, row, gate } = game();
        if (line.who !== 'lam') return false;
        const i = ORDER.findIndex((id) => RULES[id].en === line.en);
        if (i >= 0) return cave <= i && told < 2;
        if (line.en === said.bees.en) return !past && gate;
        const n = calls.findIndex(({ en }) => en === line.en);
        return n >= 0 && row <= n;
    };

    return {
        walk,
        you,
        hand,
        lam,
        duy,
        pip,
        get game() {
            return game();
        },
        get reading() {
            return reading;
        },
        close() {
            reading = false;
            if (!game().read) {
                hand.change({ read: true });
                hand.effect('open', BOARD);
            }
            emit({ type: 'changed' });
        },
        /** Q. */
        whistle() {
            if (hand.asking || reading) return;
            hand.effect('whistle', you);
            if (!inCave() || game().cave) return;
            hand.change({ cave: 1 });
            hand.effect('fireflies', you);
            solved('whistle');
        },
        get closed() {
            return closed();
        },
        get inCave() {
            return inCave();
        },
        get wraps() {
            return wraps;
        },
        /** How much longer you have to stand still, from 1 to 0. */
        get holds() {
            return wraps ? 1 - still / CALM : 0;
        },
        /** Seconds since water fell at the gate in the middle. */
        get poured() {
            return poured;
        },
        /** How far the branch has come down. */
        get grown() {
            return grown;
        },
        get crossing() {
            return crossing && !jump && swims <= 0 && game().row < 3;
        },
        /** Of the stones, from 0 to 1. */
        get water() {
            return water;
        },
        get bad() {
            return bad;
        },
        /** She is far away, and speaks out of the radio. */
        get radio() {
            return away(you, lam) > 7;
        },
        timed: (on: boolean) => {
            hand.setTimed(on);
            if (!on) water = 0;
        },
        talks: (on: boolean) => hand.speaks(on),
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            hand.step(time);
            poured += time;
            const now = game();
            if (reading || hand.waits) walk.step(STILL, time);
            else if (now.row > 3) camp(keys, time);
            else if (now.bees) stream(keys, time);
            else if (now.gate) bees(keys, time);
            else if (now.out) gates(keys, time);
            else {
                tunnel(keys, time);
                if (now.cave > 2 && you.x > CAVE[1] + 0.4) {
                    if (walk.torch) walk.toggleTorch();
                    hand.change({ out: true });
                    hand.say([said.out]);
                }
            }
            walk.look();
        },

        // What the street reads
        get goal() {
            const now = game();
            if (now.end) return;
            if (!now.met) return goals.lam;
            if (!now.read) return goals.board;
            if (!now.out) return goals.cave;
            if (!now.gate) return goals.gates;
            if (!now.bees) return goals.bees;
            if (now.built < 2) return goals.stream;
            if (now.built < 3) return asked ? goals.stream : goals.island;
            if (now.row < 4) return goals.stones;
            return now.duy ? goals.bridge : goals.duy;
        },
        quest,
        get mark() {
            const now = game();
            if (hand.asking || reading || now.end || hand.waits) return;
            if (!now.met) return { ...LAM, y: 1.9 };
            if (!now.read) return { x: BOARD.x, y: 2.5, z: BOARD.z };
            if (!now.out) {
                // The next place, so you know where the trouble is
                if (!inCave()) return { x: CAVE[0] + 0.5, y: 1.2, z: 0 };
                const x = [DARK + 1, STEPS.x + 1.2, VINES + 0.6, CAVE[1]][
                    now.cave
                ];
                return wraps
                    ? undefined
                    : { x, y: now.cave > 1 ? LEDGE + 0.9 : 1, z: 0 };
            }
            // Which gate is the question.
            if (!now.gate) return;
            if (!now.bees) return { x: 50, y: 0.9, z: -9.6 };
            if (!now.built) return { x: STUMP.x, y: 1.7, z: STUMP.z };
            if (now.built < 2) return { x: PIP.x, y: 1.2, z: PIP.z };
            if (now.built < 3) return { ...BANK, y: 0.8 };
            if (now.row < 4) return;
            return now.duy
                ? { x: 64.5, y: 1.3, z: BRIDGE[3] }
                : { ...DUY, y: 1.9 };
        },
        get busy() {
            return !!hand.asking || reading || crossing;
        },
        get done() {
            return game().end;
        },
        get isNew() {
            return !game().met;
        },
        get shot(): Run['shot'] {
            const now = game();
            if (reading) return;
            // All three gates, and what is written over them
            if (now.out && !now.gate && you.x > 34.4)
                return {
                    still: {
                        from: { x: 41.6, y: 9.2, z: 9 },
                        at: { x: 39.6, y: 0.9, z: -2.6 },
                    },
                };
            if (hand.asking === asks.branch)
                return {
                    still: {
                        from: { x: 57.6, y: 5.6, z: -3.6 },
                        at: { x: 55.6, y: 0.7, z: -14 },
                    },
                };
            if (hand.asking === asks.pip)
                return {
                    still: {
                        from: { x: 58.6, y: 4.6, z: -7.6 },
                        at: { x: 56.5, y: 0.2, z: -14.9 },
                    },
                };
            if (now.built === 3 && now.row < 4)
                return {
                    still: {
                        from: { x: 58.6, y: 8.4, z: -13.4 },
                        at: { x: 56.5, y: -0.4, z: -23.9 },
                    },
                };
            if (now.duy && (now.end || hand.waits))
                return {
                    still: {
                        from: { x: 67, y: 4.4, z: -35.4 },
                        at: { x: 64.2, y: -0.2, z: -45.4 },
                    },
                };
            return hand.waits && !now.met ? { talk: lam } : undefined;
        },
        get pose() {
            return {
                shows: hand.asking === asks.pip ? pip : undefined,
            };
        },
        get sky() {
            if (!inCave() || you.x < CAVE[0] + 0.4 || you.x > CAVE[1] - 0.8)
                return SKIES.drizzle;
            return game().cave ? SKIES.glow : SKIES.cave;
        },
        get tune() {
            return crossing ? 'water' : 'forest';
        },
        nudge() {
            const now = game();
            if (!now.met || !now.read) return;
            if (!now.out && !inCave())
                return bu(
                    'The tunnel is over there.',
                    'Hang cây ở đằng kia kìa.',
                );
            if (now.out && !now.gate)
                return bu(
                    'Which sign says I stay dry?',
                    'Bảng nào nói là mình vẫn khô ta?',
                );
        },
        hidesMeaning: hidden,
        things: () =>
            game().out && !game().gate
                ? (Object.keys(SIGNS) as LaneId[]).map((id) => ({
                      x: (LANES[id][0] + LANES[id][1]) / 2,
                      y: 2.4,
                      z: -4.2,
                      size: 0.8,
                  }))
                : crossing && game().row < 3
                  ? STONES.map((x) => ({
                        x,
                        y: 0.3,
                        z: ROWS[game().row],
                        size: 0.9,
                    }))
                  : [{ x: 64.5, y: 0.5, z: BRIDGE[3], size: 0.9 }],
        save: hand.save,
        probe: () => ({
            game: game(),
            asking: hand.asking?.id,
            talks: hand.talks,
            waits: hand.waits,
            note: hand.note,
            reading,
            wraps,
            crossing,
            water,
            armed,
            y: you.y,
            tent: TENT,
        }),
    };
}
export type GateRun = ReturnType<typeof createRun>;
