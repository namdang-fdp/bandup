// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prints, START } from '@/features/journey/street/data/street';
import type { Spot } from '@/features/journey/street/logic/spot';
import { within } from '@/features/journey/street/logic/spot';
import {
    beside,
    CARD,
    crates,
    DEAD_END,
    FALLS,
    isDry,
    map,
    parts,
    people,
    POSTER,
    rests,
    RESUME,
    shut,
    SIGN,
    slots,
    tellers,
} from '@/features/journey/street/play-3/data/map';
import {
    ORDER,
    originals,
    questions,
    type QuestionId,
} from '@/features/journey/street/play-3/data/mission';
import {
    createRun,
    type Event,
} from '@/features/journey/street/play-3/engine/run';
import * as rules from '@/features/journey/street/play-3/logic/mission';
import { collide, type Place } from '@/features/town/engine/walk';
import { away, explore, squeezes } from '../town/map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const closed = (...boxes: Place['boxes'][number][]): Place => ({
    ...map.place,
    boxes: [...map.place.boxes, ...boxes],
});
const words = closed(shut.shop, shut.backDoor, shut.plaza);
const blown = closed(shut.shop, shut.backDoor, shut.plaza, SIGN);
const chase = closed(shut.shop, shut.backDoor, SIGN);
const known = {
    words: explore(words),
    blown: explore(blown),
    chase: explore(chase),
};
/** As near as you must come to press E. */
const reached = (name: keyof typeof known, spot: Spot, reach = 1.15) =>
    known[name].spots.some((each) => away(spot, each) < reach);

it.each([
    ['words', words],
    ['blown', blown],
    ['chase', chase],
] as const)('has no way out and no gap to get stuck in: %s', (name, place) => {
    expect(known[name].escape).toBeUndefined();
    expect(squeezes(place, known[name])).toEqual([]);
});

it('lets you reach everybody and everything', () => {
    for (const name of ['words', 'blown'] as const) {
        for (const [who, { x, z }] of Object.entries(people))
            expect(reached(name, { x, z: z + 0.3 }), who).toBe(true);
        expect(reached(name, POSTER)).toBe(true);
    }
    for (const spot of [...slots.flat(), CARD])
        expect(reached('chase', spot), JSON.stringify(spot)).toBe(true);
    // Nobody is in the lane before the chase.
    expect(reached('blown', { x: 32, z: -8 })).toBe(false);
});

describe('the dry way', () => {
    it('goes from one end to the other, with holes you have to cross', () => {
        for (const { x, z } of Object.values(people))
            if (z < 0) expect(isDry({ x, z: z + 0.5 }), String(x)).toBe(true);
        const holes: number[] = [];
        let wet = 0;
        for (let x: number = people.lan.x; x < people.tu.x; x += 0.1)
            if (!isDry({ x, z: -1.5 })) wet += 0.1;
            else if (wet) {
                holes.push(wet);
                wet = 0;
            }
        expect(holes.length).toBeGreaterThan(5);
        // Short enough to run through between two showers.
        expect(Math.max(...holes)).toBeLessThan(7);
        // The middle of the road is never dry.
        expect(isDry({ x: 50, z: 0.5 })).toBe(false);
    });

    it('is blocked by the sign, and you can go round it', () => {
        expect(isDry({ x: (SIGN[0] + SIGN[1]) / 2, z: -1.5 })).toBe(true);
        expect(reached('blown', { x: 48.8, z: 0 }, 0.3)).toBe(true);
        // It does not fall on you.
        expect(FALLS[0]).toBeGreaterThan(SIGN[1] + 0.3);
    });
});

it('lets them run without touching a wall, past all their papers', () => {
    const way = rests.flatMap((rest) => rest.way);
    let from: Spot = way[0];
    for (const to of way) {
        const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);
        for (let i = 0; i <= steps; i++) {
            const x = from.x + ((to.x - from.x) * i) / Math.max(1, steps);
            const z = from.z + ((to.z - from.z) * i) / Math.max(1, steps);
            const [cx, cz] = collide(chase, x, z);
            expect(Math.hypot(cx - x, cz - z), `${x},${z}`).toBeLessThan(0.01);
        }
        from = to;
    }
    expect(within(DEAD_END, way.at(-1)!)).toBe(true);
});

it('puts you on free ground after a reload, in the right part', () => {
    const { booth, hoa, lan, vendor, card } = RESUME;
    const place = closed(...crates, SIGN);
    for (const { x, z } of [
        ...Object.values(originals).map(({ to }) => beside(people[to])),
        ...Object.values(tellers).map(({ who }) => beside(people[who])),
        booth,
        hoa,
        lan,
        vendor,
        card,
        ...RESUME.chase,
        { x: people.auntie.x, z: -1.1 },
    ])
        expect(collide(place, x, z)).toEqual([x, z]);
    RESUME.chase.forEach((spot, i) =>
        expect(within(parts[i], spot)).toBe(true),
    );
});

it('keeps the street of all chapters', () => {
    // Bu's door and the way the footprints go stay free for the others.
    for (const { x, z } of [START, ...prints])
        expect(collide(map.place, x, z)[0]).toBeCloseTo(x, 0);
    expect(tellers.deny.wrong).toBe('blue');
});

/* The run itself, without drawing: nothing may leave you with nothing to do. */

const KEYS = { x: 0, z: 0, run: false, jump: false, use: false };
function play(game: rules.Mission) {
    const events: Event[] = [];
    const run = createRun(game, (event) => {
        events.push(event);
        if (event.type !== 'say') return;
        // As the game does when a line begins.
        if (event.lines.includes(questions.doubt.reply)) run.lookThere();
    });
    return {
        run,
        events,
        wait(seconds: number, keys = {}) {
            for (let time = 0; time < seconds; time += 1 / 60)
                run.step({ ...KEYS, ...keys }, 1 / 60);
        },
    };
}
function until(id?: QuestionId) {
    let mission = { ...rules.fresh(), met: true };
    for (const each of ORDER) {
        if (each === 'rumour') mission = { ...mission, poster: true };
        if (each === id) break;
        mission = rules.ask(mission, each, questions[each].answer).mission;
    }
    return mission;
}

describe('a saved game', () => {
    it.each([...ORDER, undefined])('goes on from %s', (id) => {
        const { run, wait } = play(until(id));
        wait(12);
        // Either somebody asks, or something is to be done, and it is written on the screen.
        expect(run.goal).toBeDefined();
        if (id === 'bed' || id === 'doubt') expect(run.asking).toBe(id);
        else expect(run.asking).toBeUndefined();
        expect(run.stage).toBe(
            id === undefined
                ? 'chase'
                : ['rumour', 'claim', 'deny', 'doubt'].includes(id)
                  ? 'trace'
                  : 'carry',
        );
    });

    it('always shows who to go to, and which part of the question is known', () => {
        const at = (id?: QuestionId) => {
            const { run, wait } = play(until(id));
            wait(0.5);
            return run;
        };
        expect(play(rules.fresh()).run.mark).toMatchObject({
            x: people.hoa.x,
        });
        expect(at('left').mark).toMatchObject({ x: people.tu.x });
        expect(at('left').quest.vi).toContain('0/3');
        expect(at('rumour').mark).toMatchObject({ x: people.auntie.x });
        expect(at('rumour').quest.vi).toContain('1/3');
        // Described in English: the arrow comes only when you do not find them.
        const { run, wait } = play(until('claim'));
        wait(1);
        expect(run.mark).toBeUndefined();
        wait(13);
        expect(run.mark).toMatchObject({ x: people.vendor.x });
        expect(rules.knownOf(until())).toBe(2);
        expect(rules.knownOf({ ...until(), card: true })).toBe(3);
    });

    it('opens the letter again when it was not read', () => {
        const { run, wait } = play({
            ...until(),
            chase: true,
            stretch: 4,
            lostThem: true,
            card: true,
        });
        wait(2);
        expect(run.reading).toBe(true);
        expect(run.point(0)).toBe(false);
        expect(run.point(2)).toBe(true);
        expect(run.done).toBe(true);
    });
});

describe('time', () => {
    it('is not counted for the first sentence, and costs something only once', () => {
        const first = play(until('left'));
        first.run.ask('left', ['had left']);
        expect(first.run.limit).toBeUndefined();

        const { run, wait, events } = play(until('bed'));
        wait(1);
        expect(run.limit?.left).toBeGreaterThan(20);
        wait(60);
        expect(events.filter(({ type }) => type === 'angry')).toHaveLength(1);
        expect(run.limit).toBeUndefined();
        expect(run.asking).toBe('bed');
    });

    it('is not counted at all when you do not want it', () => {
        const { run, wait, events } = play(until('doubt'));
        run.timed(false);
        wait(40);
        expect(run.asking).toBe('doubt');
        expect(events.some(({ type }) => type === 'whisper')).toBe(false);
    });
});

it('washes the words away in the open, and not while you stand dry', () => {
    const { run, wait } = play(until('left'));
    wait(15);
    expect(run.mission.lost).toBe(0);
    wait(0.6, { z: 1 });
    wait(8);
    expect(run.mission.lost).toBeGreaterThan(3);
    expect(run.carried()![0].words.some(({ ink }) => ink === 0)).toBe(true);
});
