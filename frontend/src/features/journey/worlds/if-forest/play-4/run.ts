/** Chapter 4, frame by frame: three ways he has not taken, a chase, and a bridge of words. */
import type { Line } from '../../../data/types';
import type { Run, Target } from '../../../street/chapter';
import {
    lookAt,
    person,
    runAway,
    type Rest,
    type Runner,
} from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import { away, within, type Spot } from '../../../street/logic/spot';
import { createHand, STILL, type Event, type Keys } from '../kit/hand';
import { bu } from '../kit/lines';
import type { TreeMood } from '../place/maybe-tree';
import { SLIPPERY, STUMPS } from '../place/hill';
import { SKIES } from '../place/skies';
import {
    CROSSING,
    EXITS,
    RIFT,
    TRACK,
    TREE,
    type ExitId,
} from '../place/spots';
import { PLANKS, SILENCE, store, TALKS, type Game } from './game';
import { light, map, START } from './map';
import {
    goals,
    hints,
    quest,
    said,
    talk,
    turns,
    ways,
    WAYS,
    WITNESSES,
    type WayId,
    type WitnessId,
} from './talk';

type Near = Target &
    ({ kind: 'witness'; id: WitnessId } | { kind: 'exit'; id: ExitId });
type Stand = Spot & { face: number };

export const AT: Record<WitnessId, Stand> = {
    duy: { x: 54.2, z: -61.8, face: 0.2 },
    lam: { x: 62.4, z: -69.4, face: 0 },
    bay: { x: 73, z: -68.8, face: -0.2 },
};
/** They have run after you, and call at the forks. */
const CALLS: readonly Stand[] = [
    { x: 57.4, z: -94.4, face: 0.4 },
    { x: 54, z: -108.3, face: 0 },
    { x: 54, z: -118.4, face: 0 },
];
/** Where you hear them. */
const HEARS = [TRACK.fork, TRACK.hall, TRACK.yard] as const;
const RIGHT = [TRACK.left, TRACK.under, TRACK.stones] as const;
const WRONG = [TRACK.right, TRACK.over, TRACK.leaves] as const;
const RESTS: readonly Rest[] = [
    { way: [{ x: 60, z: -86 }], near: 99 },
    {
        way: [
            { x: 60, z: -93.4 },
            { x: 53.6, z: -94 },
            { x: 53.5, z: -104.6 },
        ],
        near: 5,
    },
    {
        way: [
            { x: 51, z: -107.4 },
            { x: 50.5, z: -111 },
            { x: 50.5, z: -117 },
        ],
        near: 5,
    },
    {
        way: [
            { x: 56.6, z: -117.6 },
            { x: 57.5, z: -120 },
            { x: 57.6, z: -127.6 },
        ],
        near: 5,
    },
    { way: [{ x: CROSSING, z: -130.6 }], near: 4 },
];
/** On the other side, with the ticket. */
const FAR: Stand = { x: CROSSING, z: -146.2, face: 0 };
const EDGE: Spot = { x: CROSSING, z: RIFT[3] + 0.6 };
/** Where you go on after a reload, by how many forks you have passed. */
const RESUME: readonly Stand[] = [
    { x: 60, z: -83.4, face: Math.PI },
    { x: 53.5, z: -97, face: Math.PI },
    { x: 50.5, z: -114.8, face: Math.PI },
    { x: 57.5, z: -124, face: Math.PI },
];
/** The middle of a plank. */
export const plankAt = (n: number): Spot => ({
    x: CROSSING,
    z: RIFT[3] - ((n + 0.5) * (RIFT[3] - RIFT[2])) / (PLANKS * TALKS),
});

export function createRun(start: Game, emit: (event: Event) => void) {
    const hand = createHand(start, store.save, emit);
    const game = () => hand.game;
    const at = start.rift
        ? { ...EDGE, face: Math.PI }
        : start.runs
          ? RESUME[start.fork]
          : START;
    /** You stand in front of something, and have to say what it means. */
    let looking: WayId | undefined;
    /** What you have done to a place: for a moment you see it. */
    let broken: { id: WayId; since: number } | undefined;
    /** Seconds since somebody called at this fork. */
    let called = 99;
    let warned = false;
    /** At the rift: Pip has asked something, and you answer. */
    let asks = false;
    let silent = 0;
    let faded = 0;
    let stands = 0;
    let rotten = 9;
    let last: 'sorry' | 'tree' | undefined;
    let begun = 0;
    const people: Record<WitnessId, ReturnType<typeof person>> = {
        duy: person(AT.duy),
        lam: person(AT.lam),
        bay: person(AT.bay),
    };
    const first = Math.min(start.fork + 1, RESTS.length - 1);
    const pip: Runner = {
        ...person(start.rift ? FAR : { ...RESTS[first].way.at(-1)!, face: 0 }),
        rest: first,
        point: 0,
        waits: true,
    };
    function call(fork: number) {
        Object.assign(people[turns[fork].who], person(CALLS[fork]));
    }
    if (start.runs && !start.rift)
        for (let i = 0; i <= Math.min(start.fork, 2); i++) call(i);

    const onGround = (): boolean => walk.you.air < 0.24;
    const walk = createWalker<Near>(map, emit, {
        at,
        solids: () =>
            // Only who jumps gets over a trunk that lies in the way.
            onGround()
                ? [
                      ...STUMPS.map(
                          ({ x, z }) =>
                              [
                                  x - 1.5,
                                  x + 1.5,
                                  z - 0.22,
                                  z + 0.22,
                                  0.34,
                              ] as const,
                      ),
                      [55.6, 59.4, -111.7, -111.1, 0.8] as const,
                  ]
                : [],
        *targets() {
            const { runs, heard, out } = game();
            if (runs || looking || hand.waits || broken) return;
            for (const id of Object.keys(WITNESSES) as WitnessId[])
                if (!heard.includes(WITNESSES[id]))
                    yield {
                        kind: 'witness',
                        id,
                        x: AT[id].x + 0.8,
                        z: AT[id].z + 0.6,
                        y: 1.5,
                        word: 'talk',
                        tells: true,
                    };
            for (const id of Object.keys(EXITS) as ExitId[]) {
                if (id !== 'burrow' && out.includes(id)) continue;
                const { x, z } = EXITS[id];
                yield {
                    kind: 'exit',
                    id,
                    x: id === 'mud' ? x + 1.9 : id === 'burrow' ? x + 0.1 : x,
                    z: id === 'mud' ? z : id === 'burrow' ? z + 2.7 : z + 0.8,
                    y: 1.2,
                    word:
                        id === 'burrow'
                            ? { en: 'Light it up', vi: 'Soi đèn vào' }
                            : { en: 'Look closely', vi: 'Xem kỹ' },
                    tells: true,
                };
            }
        },
        act(near) {
            if (near.kind === 'witness') {
                const way = WITNESSES[near.id];
                hand.say([ways[way].line]);
                hand.change({ heard: [...game().heard, way] });
                hand.then(() => hand.hint(hints.heard), { least: 1 });
                return;
            }
            const { id } = near;
            if (id === 'burrow') return burrow();
            if (!game().heard.includes(id)) return hand.hint(hints.first);
            looking = id;
            emit({ type: 'changed' });
        },
    });
    const { you } = walk;
    you.face = at.face;
    if (!start.heard.length)
        hand.then(() => hand.hint(hints.begin), { least: 0.6 });

    function burrow() {
        if (game().out.length < WAYS.length) return hand.hint(hints.dark);
        hand.say([said.way]);
        hand.then(() => {
            hand.change({ runs: true });
            emit({ type: 'cut' });
            walk.put(RESUME[0], Math.PI);
            hand.say([said.runs]);
            hand.hint(hints.run);
        });
    }

    /* The chase */

    function chase(keys: Keys, dt: number) {
        const { fork } = game();
        const slips = SLIPPERY.some((area) => within(area, you));
        walk.step(keys, dt, slips ? 0.55 : 1);
        begun += dt;
        // He runs on when you come near, and only where you may follow.
        const gone = runAway(pip, you, dt, {
            rests: RESTS,
            speed: 5.6,
            crates: [],
            found: pip.rest <= fork,
        });
        if (gone) hand.effect('hop', pip);
        called += dt;
        if (fork < 3) {
            if (within(HEARS[fork], you) && called > 9 && !hand.talks) {
                called = 0;
                call(fork);
                hand.say([turns[fork].line]);
                emit({ type: 'changed' });
            }
            const deep = (area: readonly number[]) =>
                within(area as never, you) &&
                you.z < area[3] - (fork === 1 ? 3.4 : 2);
            if (deep(RIGHT[fork])) {
                hand.change({ fork: fork + 1 });
                hand.mark(`fork ${fork + 1}`, true, turns[fork].right);
                called = 99;
                warned = false;
            } else if (deep(WRONG[fork]) && !warned) {
                warned = true;
                hand.mark(`fork ${fork + 1}`, false, turns[fork].wrong);
                emit({ type: 'shock' });
                hand.effect(fork === 2 ? 'slide' : 'wood', you);
                if (fork === 2) {
                    // Down, and back to where the leaves begin
                    walk.put({ x: 50.5, z: TRACK.leaves[3] + 0.8 }, 0);
                    warned = false;
                }
            } else if (within(HEARS[fork], you)) warned = false;
            return;
        }
        if (within(TRACK.edge, you)) {
            hand.change({ rift: true });
            Object.assign(pip, person(FAR));
            hand.effect('hop', pip);
            emit({ type: 'changed' });
            rift();
        }
    }

    /* Over the rift */

    function rift() {
        stands = 0;
        hand.say([said.stop]);
        hand.hint(hints.bridge);
        hand.then(question, { least: 1 });
    }
    function question() {
        const { talked } = game();
        if (talked >= TALKS) return arrive();
        hand.say([talk[talked].pip]);
        asks = true;
        silent = 0;
        faded = 0;
        emit({ type: 'changed' });
    }
    /** The plank you stand on, or the edge. */
    const place = (): Spot => (stands ? plankAt(stands - 1) : EDGE);
    function bridge(dt: number) {
        walk.wait(dt);
        rotten += dt;
        // Bu walks as far as the words go.
        const to = place();
        const far = away(you, to);
        const moves = far > 0.05;
        if (moves) {
            const reach = Math.min(far, 2.4 * dt);
            you.x += ((to.x - you.x) / far) * reach;
            you.z += ((to.z - you.z) / far) * reach;
            you.stride += reach * 6.2;
            you.face = to.z < you.z ? Math.PI : 0;
        }
        you.pace = moves ? 1 : 0;
        you.speed = 0;
        you.y = 0;
        if (!asks || hand.talks || !hand.timed) return;
        silent += dt;
        if (silent < SILENCE) return;
        silent = 0;
        // Nothing can fade behind somebody who still stands on the edge.
        if (!stands) return hand.hint(hints.fades);
        faded++;
        hand.effect('fizz', you);
        if (faded < 2) return hand.hint(hints.fades);
        faded = 0;
        stands = 0;
        emit({ type: 'cut' });
        walk.put(EDGE, Math.PI);
        hand.hint(hints.back);
        emit({ type: 'changed' });
    }
    function arrive() {
        asks = false;
        last = 'sorry';
        walk.put({ x: CROSSING - 0.9, z: FAR.z + 0.3 }, Math.PI / 2);
        emit({ type: 'changed' });
        hand.say(said.sorry);
        hand.then(
            () => {
                last = 'tree';
                hand.effect('rumble', TREE);
                emit({ type: 'effect', name: 'slam', at: TREE });
                emit({ type: 'shock' });
                hand.then(
                    () => {
                        hand.say([said.tree]);
                        hand.then(() => {
                            hand.change({ end: true });
                            emit({ type: 'over' });
                        });
                    },
                    { least: 2 },
                );
            },
            { most: 24 },
        );
    }
    if (start.rift && !start.end)
        hand.then(
            () => {
                // What was said is still there.
                stands = start.talked * PLANKS;
                question();
            },
            { least: 0.5 },
        );

    return {
        walk,
        you,
        hand,
        people,
        pip,
        get game() {
            return game();
        },
        get looking() {
            return looking;
        },
        /** What the sentence and the place tell together: 1 is that he did not. */
        judge(option: number) {
            const id = looking;
            if (!id) return;
            looking = undefined;
            const right = option === 1;
            hand.mark(`way ${id}`, right, right ? ways[id].why : ways[id].no);
            if (right) {
                hand.change({ out: [...game().out, id] });
                if (game().out.length === WAYS.length)
                    hand.then(() => hand.hint(hints.left), { least: 4 });
                return;
            }
            // You go there yourself, and it is easy to hear.
            broken = { id, since: 0 };
            emit({ type: 'shock' });
            hand.effect({ mud: 'mud', bell: 'bell', wall: 'birds' }[id], you);
            hand.say([ways[id].line]);
        },
        /** Not now. */
        leave() {
            looking = undefined;
            emit({ type: 'changed' });
        },
        get broken() {
            return broken;
        },
        /** One of the two sentences at the rift. */
        speak(option: number) {
            const now = talk[game().talked];
            if (!asks || !now || hand.waits) return;
            const right = option === now.right;
            hand.mark(
                `talk ${game().talked + 1}`,
                right,
                right ? now.why : now.no,
            );
            const { en, vi } = now.options[option];
            silent = 0;
            if (!right) {
                rotten = 0;
                hand.effect('crack', you);
                emit({ type: 'shock' });
                hand.say([{ who: 'bu', en, vi: '' }, said.nonsense]);
                return;
            }
            asks = false;
            faded = 0;
            const talked = game().talked + 1;
            stands = talked * PLANKS;
            hand.change({ talked });
            hand.effect('plank', you);
            hand.say([{ who: 'bu', en, vi }]);
            hand.then(question, { least: 1.6 });
        },
        get asks() {
            return asks && !hand.waits;
        },
        /** The plank under your feet, counted from one. */
        get stands() {
            return stands;
        },
        /** How many planks behind you have faded, and how near the next one is, from 0 to 1. */
        get faded() {
            return faded;
        },
        get silent() {
            return silent / SILENCE;
        },
        get rotten() {
            return rotten;
        },
        get last() {
            return last;
        },
        get treeMood(): TreeMood {
            return last === 'tree' || game().end ? 'confused' : 'asleep';
        },
        timed: (on: boolean) => hand.setTimed(on),
        talks: (on: boolean) => hand.speaks(on),
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            hand.step(time);
            const { runs, rift: over, end } = game();
            for (const id of Object.keys(people) as WitnessId[])
                lookAt(people[id], you, time);
            if (broken && (broken.since += time) > 3) {
                broken = undefined;
                emit({ type: 'changed' });
            }
            if (end) walk.wait(time);
            else if (last) {
                walk.wait(time);
                you.pace = 0;
                lookAt(pip, you, time);
            } else if (over) {
                lookAt(pip, you, time);
                bridge(time);
            } else if (runs) chase(keys, time);
            else
                walk.step(looking || hand.waits || broken ? STILL : keys, time);
            walk.look();
        },

        get goal() {
            const now = game();
            if (now.end || last) return;
            if (now.rift) return goals.talk(now.talked);
            if (now.runs) return goals.chase;
            return now.out.length === WAYS.length
                ? goals.burrow
                : goals.ways(now.out.length);
        },
        quest,
        get mark() {
            const now = game();
            if (looking || hand.waits || now.rift || broken) return;
            if (now.runs) return { x: pip.x, y: 1.3, z: pip.z };
            const next = WAYS.find((id) => !now.out.includes(id));
            if (!next)
                return {
                    x: EXITS.burrow.x + 0.3,
                    y: 1.7,
                    z: EXITS.burrow.z + 1.9,
                };
            if (!now.heard.includes(next)) {
                const { x, z } = AT[ways[next].who];
                return { x, y: 1.9, z };
            }
            return { ...EXITS[next], y: next === 'bell' ? 2.6 : 1.5 };
        },
        get busy() {
            return !!looking || (game().rift && !game().end);
        },
        get done() {
            return game().end;
        },
        get isNew() {
            return !game().heard.length;
        },
        get shot(): Run['shot'] {
            const now = game();
            if (last === 'tree' || now.end)
                return {
                    still: {
                        from: { x: 61.5, y: 3.2, z: -142.4 },
                        at: { x: 59.2, y: 3.4, z: -162 },
                    },
                };
            if (last)
                return {
                    still: {
                        from: { x: 60.6, y: 2.6, z: -141 },
                        at: { x: 58.7, y: 0.7, z: -146.2 },
                    },
                };
            if (now.rift)
                return {
                    still: {
                        // The panel lies over the lower third, so everybody stands above it.
                        from: { x: 64, y: 12.4, z: -124.4 - now.talked * 1.3 },
                        at: { x: 58.8, y: -3.7, z: -138 - now.talked * 0.7 },
                    },
                };
            if (looking) {
                const { x, z } = EXITS[looking];
                return {
                    still: {
                        from: { x: x + 1.8, y: 4.4, z: z + 7.4 },
                        at: { x, y: 0.1, z: z + 0.6 },
                    },
                };
            }
            return now.runs ? { zoom: 1.12 } : { zoom: 1.08 };
        },
        get sky() {
            const { rift: over, runs } = game();
            light.z = over ? -146 : runs ? -105 : -65;
            return over ? SKIES.sunset : runs ? SKIES.later : SKIES.late;
        },
        get tune() {
            const now = game();
            if (now.rift) return last === 'tree' ? undefined : 'maybe';
            return now.runs ? 'rush' : 'forest';
        },
        nudge() {
            const { runs, out, rift: over } = game();
            if (runs || over) return;
            return out.length < 3
                ? bu('Did it happen or not?', 'Chuyện đó có xảy ra không ta?')
                : undefined;
        },
        hidesMeaning(line: Line) {
            const id = WAYS.find((each) => ways[each].line.en === line.en);
            if (id) return !game().out.includes(id);
            const fork = turns.findIndex((turn) => turn.line.en === line.en);
            return fork >= 0 && game().fork <= fork;
        },
        things: () => [],
        save: hand.save,
        probe: () => ({
            game: game(),
            talks: hand.talks,
            waits: hand.waits,
            note: hand.note,
            looking,
            broken,
            asks,
            stands,
            faded,
            silent,
            last,
            begun,
            pip: { x: pip.x, z: pip.z, rest: pip.rest, waits: pip.waits },
        }),
    };
}
export type HillRun = ReturnType<typeof createRun>;
