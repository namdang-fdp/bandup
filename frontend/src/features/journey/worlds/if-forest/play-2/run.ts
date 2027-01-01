/** Chapter 2, frame by frame: three wishes, a garden with a guard, and four dreams that come true. */
import type { Run, Target } from '../../../street/chapter';
import { lookAt, person } from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import { angle, away, within, type Spot } from '../../../street/logic/spot';
import { createHand, STILL, type Event, type Keys } from '../kit/hand';
import { bu, colonel as honk } from '../kit/lines';
import { spoken } from '../kit/ask';
import { TALL, type FormId } from '../place/forms';
import { SKIES } from '../place/skies';
import {
    BACK_GATE,
    BUCKET,
    FLOWERS,
    GATEWAY,
    HIVE_ROW,
    ISLET,
    JAR,
    POND,
    ROOF_LAMP,
} from '../place/spots';
import { createColonel } from './colonel';
import { DOUBTS, DREAM, LINE, store, type Game } from './game';
import { map, START } from './map';
import {
    asks,
    FORM,
    GIFT_IDS,
    goals,
    hints,
    ITEMS,
    quest,
    said,
    WISHERS,
    wishes,
    type AskId,
    type GiftId,
    type ItemId,
    type WisherId,
} from './talk';

type Near = Target &
    (
        | { kind: 'wisher'; id: WisherId }
        | { kind: 'flowers'; id: ItemId }
        | { kind: 'item'; id: ItemId }
        | { kind: 'bucket' }
        | { kind: 'gate' }
    );

export const YARD_SPOTS: Record<WisherId, Spot & { face: number }> = {
    pip: { x: 18.6, z: -21.6, face: 0.3 },
    bay: { x: 24, z: -21.7, face: 0 },
    duy: { x: 29.4, z: -21.6, face: -0.3 },
};
/** At the back gate in the end. */
export const END_SPOTS: Record<WisherId, Spot & { face: number }> = {
    bay: { x: 22.3, z: -46.1, face: 0.5 },
    pip: { x: 25.9, z: -45.9, face: -0.5 },
    duy: { x: 29.4, z: -21.6, face: -0.3 },
};
const ROPE: Spot = { x: ISLET.x, z: ISLET.z };
/** Bees fly here. */
const STINGS = [HIVE_ROW.x0 - 0.8, 42, -48, HIVE_ROW.z + 0.9] as const;
const IN = 1.05;
/** How far from your place in line is too far. */
const LOOSE = 1.15;
/** What you have to be to get something, and what you hear when you are not. */
const NEEDS = { lantern: 'lantern', rope: 'pond', honey: 'stung' } as const;
const SPOTS: Record<ItemId, Spot & { y: number }> = {
    lantern: { ...ROOF_LAMP, z: ROOF_LAMP.z + 0.7 },
    rope: { ...ROPE, y: 0.3 },
    honey: { ...JAR, y: 0.4 },
};

type Dream = { id: AskId; left: number };

export function createRun(
    start: Game,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    const hand = createHand(start, store.save, emit);
    const game = () => hand.game;
    const open = () => game().gifts.length === 3;
    const resume = () => {
        if (start.key) return { x: 24, z: -44, face: Math.PI };
        return open() ? { x: 24, z: -24.6, face: Math.PI } : START;
    };
    /** Whose wish you have just heard. */
    let giving: WisherId | undefined;
    /** In which flowers you are putting a sentence together. */
    let bush: ItemId | undefined;
    let dream: Dream | undefined;
    /** The last dream, on its way out: a wrong one is only there for a moment. */
    let fades: { id: AskId; part: number } | undefined;
    let doubt = 0;
    let doubted = false;
    let stepped = 0;
    let inLine = 0;
    let joined = false;
    let strange = false;
    let ending = false;
    let given = 9;
    /** You have stood at the water once. */
    let atPond = false;
    const colonel = createColonel({ x: 24, z: -31.2 }, random);
    const people = {
        pip: person(YARD_SPOTS.pip),
        bay: person(YARD_SPOTS.bay),
        duy: person(YARD_SPOTS.duy),
    };

    const walk = createWalker<Near>(map, emit, {
        at: resume(),
        solids: () => [
            ...(open() ? [] : [[23, 25, -25.9, -25.6, 1] as const]),
            ...(dream?.id === 'rope' ? [] : [[...POND, 0.4] as const]),
        ],
        *targets() {
            if (hand.asking || giving || hand.waits || ending) return;
            const { gifts, items, told, key } = game();
            if (!open())
                for (const id of WISHERS)
                    if (!gifts.includes(id)) {
                        const { x, z } = YARD_SPOTS[id];
                        yield {
                            kind: 'wisher',
                            id,
                            x: x + (id === 'duy' ? -0.9 : 0.9),
                            z: z + 0.4,
                            y: id === 'pip' ? 1 : 1.5,
                            word: 'talk',
                            tells: true,
                        };
                    }
            if (key)
                yield {
                    kind: 'gate',
                    x: BACK_GATE.x,
                    z: BACK_GATE.z + 0.5,
                    y: 1.4,
                    word: { en: 'Open', vi: 'Mở cổng' },
                    tells: true,
                };
            if (!open() || key) return;
            if (dream?.id === 'key') return;
            for (const id of ITEMS) {
                const done = items.includes(id);
                if (!done && away(walk.you, SPOTS[id]) < 1.35)
                    yield {
                        kind: 'item',
                        id,
                        ...SPOTS[id],
                        word: 'take',
                        tells: true,
                    };
                if (awake() && (!done || told))
                    yield {
                        kind: 'flowers',
                        id,
                        ...FLOWERS[id],
                        y: 1.1,
                        word: {
                            en: 'Hide and imagine',
                            vi: 'Nấp và tưởng tượng',
                        },
                        tells: true,
                    };
            }
            if (!told)
                yield {
                    kind: 'bucket',
                    ...BUCKET,
                    y: 0.8,
                    word: { en: 'Knock on the bucket', vi: 'Gõ xô cám' },
                    tells: true,
                };
        },
        act(near) {
            if (near.kind === 'wisher') {
                giving = near.id;
                hand.say([wishes[near.id].wish]);
                emit({ type: 'changed' });
            }
            if (near.kind === 'flowers') imagine(near.id);
            if (near.kind === 'item') take(near.id);
            if (near.kind === 'bucket') {
                hand.effect('bucket', BUCKET);
                colonel.feed();
                hand.hint(hints.bucket);
            }
            if (near.kind === 'gate') finish();
        },
    });
    const { you } = walk;
    you.face = resume().face;

    /** No dream, or one that has done what it was for. */
    const awake = () =>
        !dream || game().items.some((each) => each === dream?.id);

    /* In the flowers */

    const hidden = () =>
        ITEMS.some((id) => away(you, FLOWERS[id]) < IN) ||
        you.z > GATEWAY[2] - 0.3;
    function imagine(id: ItemId) {
        const now: AskId = game().told ? 'key' : id;
        walk.put(FLOWERS[id], 0);
        bush = id;
        if (game().said.includes(now)) {
            // Once is enough: now Bu knows how to dream this.
            hand.say([bu(spoken(asks[now].answer), asks[now].meaning)]);
            return become(now);
        }
        // Pip looks out of the flowers.
        Object.assign(
            people.pip,
            person({
                x: FLOWERS[id].x + 1.5,
                z: FLOWERS[id].z + 0.5,
                face: -0.9,
            }),
        );
        hand.ask(asks[now], {
            first: !game().said.length,
            right() {
                hand.change({ said: [...game().said, now] });
                become(now);
            },
            wrong() {
                fades = { id: now, part: 0.55 };
                hand.effect('fizz', you);
            },
        });
    }
    function become(id: AskId) {
        bush = undefined;
        dream = { id, left: id === 'key' ? Infinity : hand.timed ? DREAM : 60 };
        strange = false;
        hand.effect('magic', you);
        if (id === 'key') {
            colonel.halt();
            joined = false;
            inLine = 0;
            hand.then(() => hand.hint(hints.line));
        }
        emit({ type: 'changed' });
    }
    function wake() {
        if (!dream) return;
        fades = { id: dream.id, part: 1 };
        dream = undefined;
        hand.effect('fizz', you);
        emit({ type: 'changed' });
    }
    function take(id: ItemId) {
        if (dream?.id !== id) {
            hand.hint(hints[NEEDS[id]]);
            return;
        }
        const items = [...game().items, id];
        hand.change({ items });
        hand.effect('scoop', you);
        emit({ type: 'note' });
        if (items.length < 3) return;
        wake();
        if (id === 'rope') {
            walk.put({ x: 24, z: -33.2 }, 0);
            emit({ type: 'cut' });
        }
        keyTold();
    }
    function keyTold() {
        hand.say(said.key);
        hand.then(() => hand.change({ told: true }));
    }

    /* The guard */

    function throwOut() {
        doubt = 0;
        hand.effect('honk', colonel.body);
        hand.say([said.out]);
        emit({ type: 'cut' });
        walk.put({ x: 24, z: -24.2 }, Math.PI);
        hand.hint(hints.thrown);
        colonel.calm();
        hand.change({
            missed: {
                ...game().missed,
                thrown: (game().missed.thrown ?? 0) + 1,
            },
        });
    }
    function suspect(text: typeof hints.seen) {
        doubt++;
        doubted = true;
        hand.effect('honk', colonel.body);
        emit({ type: 'shock' });
        if (doubt >= DOUBTS) throwOut();
        else {
            hand.say([honk('HONK!', 'Két!')]);
            hand.hint(text);
        }
    }
    function guard(dt: number) {
        const begun = colonel.step(dt, you, (game().missed.thrown ?? 0) * 1.5);
        if (begun === 'warn') {
            hand.effect('ask', colonel.body);
            doubted = false;
        }
        if (begun) emit({ type: 'changed' });
        if (colonel.phase !== 'looks' || doubted) return;
        if (dream) {
            if (!strange && !hidden()) {
                strange = true;
                hand.hint(hints.strange);
            }
            return;
        }
        if (!hidden() && !bush) suspect(hints.seen);
    }

    /* As long as you dream */

    function garden(keys: Keys, dt: number) {
        guard(dt);
        if (bush) return walk.wait(dt);
        const was = dream?.id;
        walk.step(keys, dt);
        if (dream && dream.left !== Infinity) {
            dream.left -= dt;
            if (dream.left <= 0) {
                wake();
                if (within(POND, you)) {
                    hand.effect('splash', you);
                    emit({ type: 'cut' });
                    walk.put({ x: 24, z: -33.2 }, 0);
                    hand.hint(hints.wet);
                } else hand.hint(hints.over);
            }
        }
        stepped += dt;
        if (dream?.id === 'lantern') lift(TALL - 0.06);
        else if (dream?.id === 'rope')
            lift(0.45 + Math.sin(stepped * 5) * 0.07);
        else if (was === 'lantern' || was === 'rope') you.rise = 0;
        const [x0, x1, z0, z1] = POND;
        const shore = [x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5] as const;
        if (!dream && !atPond && within(shore, you)) {
            atPond = true;
            if (!game().items.includes('rope')) hand.hint(hints.pond);
        }
        if (
            dream?.id !== 'honey' &&
            !game().items.includes('honey') &&
            within(STINGS, you)
        ) {
            hand.effect('bees', you);
            emit({ type: 'shock' });
            walk.put({ x: FLOWERS.honey.x - 1.3, z: FLOWERS.honey.z }, 0);
            hand.mark('honey bees', false, hints.stung);
        }
    }
    /** Off the ground, on long legs or on wings. */
    function lift(height: number) {
        you.air += (height - you.air) * 0.25;
        you.rise = 0;
    }

    /* In line */

    function leave(text: typeof hints.far) {
        joined = false;
        inLine = 0;
        colonel.halt();
        hand.effect('honk', colonel.body);
        hand.mark('line', false, text);
    }
    function march(keys: Keys, dt: number) {
        colonel.step(dt, you);
        walk.step(keys, dt, 0.55);
        const far = away(you, colonel.slot);
        if (!joined) {
            if (far > 0.55) return;
            joined = true;
            colonel.fallIn();
            emit({ type: 'changed' });
            return;
        }
        const moves = !!(keys.x || keys.z);
        if (keys.run && moves) return leave(hints.ran);
        if (far > LOOSE) return leave(hints.far);
        if (!colonel.goes && colonel.since > 0.75 && moves)
            return leave(hints.moved);
        inLine += dt;
        if (inLine < LINE) return;
        hand.change({ key: true });
        hand.effect('key', you);
        hand.mark('trust', true, hints.trust);
        colonel.halt();
        wake();
    }
    function finish() {
        ending = true;
        hand.effect('gate', you);
        emit({ type: 'cut' });
        walk.put({ x: 24, z: -45.4 }, 0);
        Object.assign(people.bay, person(END_SPOTS.bay));
        Object.assign(people.pip, person(END_SPOTS.pip));
        hand.say(said.end);
        hand.then(
            () => {
                hand.change({ end: true });
                emit({ type: 'over' });
            },
            { most: 32 },
        );
    }

    // The page was loaded again after the third thing, before she could speak.
    if (start.items.length === 3 && !start.told)
        hand.then(keyTold, { least: 0.5 });

    return {
        walk,
        you,
        hand,
        colonel,
        people,
        get game() {
            return game();
        },
        get giving() {
            return giving;
        },
        get ending() {
            return ending;
        },
        /** You give something to the one who has just spoken. */
        give(gift: GiftId) {
            const who = giving;
            if (!who) return;
            const { gift: wanted, wrong, why, no } = wishes[who];
            const right = gift === wanted;
            hand.mark(`gift ${who}`, right, right ? why : no);
            if (!right) {
                hand.say([wrong]);
                return;
            }
            giving = undefined;
            given = 0;
            hand.effect('magic', YARD_SPOTS[who]);
            hand.change({ gifts: [...game().gifts, who] });
            if (open()) {
                hand.effect('creak', you);
                hand.then(() => hand.hint(hints.open), { least: 5 });
            }
        },
        /** Not now: asks somebody else first. */
        later() {
            giving = undefined;
            emit({ type: 'changed' });
        },
        get dream() {
            return dream;
        },
        get doubt() {
            return doubt;
        },
        /** What Bu looks like. */
        get form(): { id: FormId; part: number } | undefined {
            if (dream) return { id: FORM[dream.id], part: 1 };
            return fades && { id: FORM[fades.id], part: fades.part };
        },
        get bush() {
            return bush;
        },
        /** How far you have come in line, from 0 to 1. */
        get inLine() {
            return inLine / LINE;
        },
        get joined() {
            return joined;
        },
        timed: (on: boolean) => hand.setTimed(on),
        talks: (on: boolean) => hand.speaks(on),
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            const had = !!hand.limit;
            hand.step(time);
            if (had && !hand.limit && hand.asking && hand.timed)
                suspect(hints.slow);
            given += time;
            if (fades && (fades.part -= time * 1.6) <= 0) fades = undefined;
            for (const id of WISHERS) lookAt(people[id], you, time);
            if (giving || ending || hand.waits) {
                // What you dream waits with you.
                walk.step(STILL, time);
                if (dream?.id === 'lantern') lift(TALL - 0.06);
            } else if (!open()) walk.step(keys, time);
            else if (dream?.id === 'key') march(keys, time);
            else if (game().key) {
                walk.step(keys, time);
                colonel.step(time, you);
            } else garden(keys, time);
            walk.look();
        },

        get goal() {
            const now = game();
            if (now.end) return;
            if (!open()) return goals.wishes(now.gifts.length);
            if (now.key) return goals.gate;
            if (dream?.id === 'key') return goals.line;
            return now.told || now.items.length === 3
                ? goals.key
                : goals.items(now.items.length);
        },
        quest,
        get mark() {
            const now = game();
            if (hand.asking || giving || hand.waits || ending || now.end)
                return;
            if (!open()) {
                const next = WISHERS.find((id) => !now.gifts.includes(id))!;
                return { ...YARD_SPOTS[next], y: next === 'pip' ? 1.3 : 1.9 };
            }
            if (now.key) return { ...BACK_GATE, y: 1.5 };
            if (dream?.id === 'key')
                return joined ? undefined : { ...colonel.slot, y: 0.5 };
            if (dream && !awake()) {
                const at = SPOTS[dream.id as ItemId];
                return { ...at, y: at.y + 0.3 };
            }
            if (now.told) return { ...FLOWERS.rope, y: 1.2 };
            const next = ['rope', 'lantern', 'honey'].find(
                (id) => !now.items.includes(id as ItemId),
            ) as ItemId | undefined;
            return next && { ...FLOWERS[next], y: 1.2 };
        },
        get busy() {
            return !!hand.asking || !!giving || ending;
        },
        get done() {
            return game().end;
        },
        get isNew() {
            return !game().gifts.length && !Object.keys(game().missed).length;
        },
        get shot(): Run['shot'] {
            if (giving) return { talk: YARD_SPOTS[giving] };
            if (ending)
                return {
                    still: {
                        from: { x: 25.2, y: 3.4, z: -39.4 },
                        at: { x: 24.1, y: 0.5, z: -46 },
                    },
                };
            if (bush) return { talk: people.pip };
            if (hand.waits && game().items.length === 3)
                return {
                    still: {
                        from: { x: 25.6, y: 3.6, z: -15.4 },
                        at: { x: 24.2, y: 0.7, z: -21.8 },
                    },
                };
            return open() ? { zoom: 1.24 } : { zoom: 1.05 };
        },
        get sky() {
            return SKIES.afternoon;
        },
        get tune() {
            return open() && !ending ? 'goose' : 'forest';
        },
        nudge() {
            if (!open() || game().told) return;
            return bu('Into the flowers, quick!', 'Chui vào bụi hoa, nhanh!');
        },
        hidesMeaning: (line: { en: string }) => {
            const id = WISHERS.find((who) => wishes[who].wish.en === line.en);
            return !!id && !game().gifts.includes(id);
        },
        things: () => [],
        save: hand.save,
        /** Seconds since somebody got the right thing. */
        get given() {
            return given;
        },
        probe: () => ({
            game: game(),
            asking: hand.asking?.id,
            talks: hand.talks,
            waits: hand.waits,
            note: hand.note,
            giving,
            bush,
            dream,
            doubt,
            inLine,
            joined,
            phase: colonel.phase,
            goes: colonel.goes,
            slot: colonel.slot,
            colonel: { x: colonel.body.x, z: colonel.body.z },
            gifts: GIFT_IDS,
            angle: angle(you, colonel.body),
        }),
    };
}
export type GardenRun = ReturnType<typeof createRun>;
