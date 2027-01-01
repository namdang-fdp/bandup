// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sentence } from '@/features/journey/street/logic/sentence';
import { film } from '@/features/journey/street/play-1/data/film';
import {
    bins,
    guides,
    map,
    PHOTO,
    resume,
    stacks,
    stands,
    zones,
} from '@/features/journey/street/play-1/data/map';
import {
    grammar,
    notes,
    nudges,
    said,
    steps,
    stepOf,
    type StepId,
} from '@/features/journey/street/play-1/data/talk';
import {
    createRun,
    type Event,
    type ParcelRun,
} from '@/features/journey/street/play-1/engine/run';
import { chatOf } from '@/features/journey/street/play-1/logic/chat';
import {
    aim,
    fit,
    fits,
    keep,
    leads,
} from '@/features/journey/street/play-1/logic/finder';
import {
    answer,
    canAnswer,
    CLUSTERS,
    clusterOf,
    finish,
    fresh,
    IN_PHOTO,
    match,
    nextStep,
    partOf,
    store,
    type Game,
} from '@/features/journey/street/play-1/logic/game';
import * as air from '@/features/journey/street/play-1/logic/signal';
import { away, explore } from '../town/map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

beforeEach(() => localStorage.clear());

const solve = (game: Game, ...ids: StepId[]) =>
    ids.reduce((now, id) => answer(now, id, stepOf(id).answer).game, game);
const chatted = () => solve(fresh(), ...CLUSTERS.slice(0, -1).flat());

describe('the sentences', () => {
    it.each([
        ['contact', "My parcel isn't here. Who should I contact?"],
        ['cutOff', 'I called you, but we were cut off.'],
        ['signal', 'The signal is very weak because of the storm.'],
        ['hangUp', "Please don't hang up. I'm checking your order."],
        ['image', "I'm sending you an image from the driver's phone."],
        ['clear', "It isn't very clear. Can you send a bigger one?"],
        ['callBack', "I'll call you back in ten minutes."],
        ['parcel', 'The parcel was at the door.'],
        ['ground', 'The ground was already wet.'],
        ['theatre', 'The lights were on in the old theatre.'],
        ['report', 'I would like to report a missing parcel.'],
    ] as const)('%s', (id, text) => {
        const step = stepOf(id);
        expect(sentence(step, step.answer)).toBe(text);
        expect(step.meaning).not.toBe('');
    });

    it('have one right piece, and every other one is misunderstood', () => {
        for (const step of steps) {
            const right = step.pieces.filter(
                (piece) => answer(fresh(), step.id, [piece]).right,
            );
            expect(right, step.id).toEqual(step.answer);
            expect(step.pieces.length, step.id).toBeGreaterThan(1);
            for (const piece of step.pieces.filter((p) => !right.includes(p))) {
                const { reply } = answer(fresh(), step.id, [piece]);
                expect(reply.who, piece).toBe('shop');
                expect(reply.en, piece).not.toBe(step.reply.en);
            }
            expect(grammar[step.page], step.id).toBeDefined();
        }
    });

    it.each([
        ['contact', 'whisper', "Whisper? I can't hear you at all!"],
        ['contact', 'pause', 'Pause what? Your order?'],
        ['signal', 'image', "Which image? I haven't sent one yet."],
        [
            'cutOff',
            'hung up',
            "Sorry, I don't understand. Can you write that again?",
        ],
    ] as const)('%s with "%s"', (id, piece, reply) =>
        expect(answer(fresh(), id, [piece]).reply.en).toBe(reply),
    );

    it('name nobody who could have done it', () => {
        const lines = [
            ...steps.flatMap(({ reply, wrong, pieces, why, item }) => [
                reply,
                ...wrong.map(({ line }) => line),
                ...pieces.map((en) => ({ en, vi: '' })),
                why,
                item,
            ]),
            ...Object.values(notes),
            ...Object.values(nudges),
            ...Object.values(said.calls),
            ...Object.values(said.scolds),
            ...[
                said.start,
                said.struck,
                said.left,
                said.empty,
                said.bin,
                said.lights,
                said.heavy,
            ],
            ...grammar.flatMap(({ title, note }) => [title, note]),
        ];
        for (const { en, vi } of lines)
            expect(`${en} ${vi}`).not.toMatch(/\b(Nam|Hoa|Tu|Tư)\b/);
    });
});

describe('the signal', () => {
    const on = (left = 1): air.Signal => ({
        ...air.search(),
        phase: 'on',
        left,
    });
    const pass = (
        signal: air.Signal,
        far: number,
        seconds: number,
        shrinks = true,
    ) => {
        const turns: air.Turn[] = [];
        for (let time = 0; time < seconds; time += 0.05) {
            const next = air.tick(signal, far, shrinks, 0.05);
            signal = next.signal;
            if (next.turn) turns.push(next.turn);
        }
        return { signal, turns };
    };

    it('is there only inside', () => {
        expect(pass(air.search(), 3, 1).turns).toEqual([]);
        expect(pass(air.search(), 0.5, 1).turns).toEqual(['on']);
        // Not high enough on the boxes
        expect(pass(air.search(), Infinity, 1).turns).toEqual([]);
    });
    it('runs out after about twenty seconds, and comes back somewhere else', () => {
        expect(pass(on(), 0, air.LIFE - 1).turns).toEqual([]);
        const gone = pass(on(), 0, air.LIFE + 1);
        expect(gone.turns).toEqual(['cut']);
        expect(gone.signal).toMatchObject({ phase: 'dead', moves: 1 });
        expect(pass(gone.signal, 0, 5).signal.phase).toBe('on');
    });
    it('never runs out without a time limit', () => {
        const { signal, turns } = pass(on(), 0, 120, false);
        expect(turns).toEqual([]);
        expect(signal.left).toBe(1);
    });
    it('is cut when you walk away, but not by one step', () => {
        expect(pass(on(), 3, 0.3).turns).toEqual([]);
        const gone = pass(on(0.2), 3, 1);
        expect(gone.turns).toEqual(['cut']);
        expect(gone.signal.phase).toBe('hunt');
        expect(gone.signal.left).toBeGreaterThanOrEqual(0.6);
    });
    it('grows with a right answer and never ends with a wrong one', () => {
        expect(air.radius(air.answered(on(0.3), true))).toBeGreaterThan(
            air.radius(on(0.3)),
        );
        expect(air.answered(on(0.9), true).left).toBe(1);
        let signal = on();
        for (let i = 0; i < 9; i++) {
            const next = air.answered(signal, false);
            expect(next.left).toBeLessThanOrEqual(signal.left);
            expect(next.left).toBeGreaterThan(0);
            signal = next;
        }
    });
    it('beeps quicker and shows more when you come near', () => {
        expect(air.pause(1)).toBeLessThan(air.pause(6));
        expect(air.bars(air.search(), 9, false)).toBe(0);
        expect(air.bars(air.search(), 9, true)).toBe(1);
        expect(air.bars(air.search(), 2, false)).toBe(1);
        expect(air.bars(on(0.1), 0, false)).toBe(2);
        expect(air.bars(on(), 0, false)).toBe(4);
        expect(air.bars({ ...on(), phase: 'dead' }, 0, true)).toBe(0);
    });
});

describe('the two photos', () => {
    it('fit at one view only, which the keys can reach from anywhere', () => {
        for (const yaw of [-0.7, 0.3, 0.7])
            for (const h of [0.3, 1.7]) {
                let view = { yaw: PHOTO.yaw + yaw, h };
                expect(fits(view, PHOTO)).toBe(false);
                let before = fit(view, PHOTO);
                for (let i = 0; i < 400 && !fits(view, PHOTO); i++) {
                    const keys = {
                        x:
                            Math.abs(view.yaw - PHOTO.yaw) > 0.02
                                ? Math.sign(yaw)
                                : 0,
                        z:
                            Math.abs(view.h - PHOTO.h) > 0.04
                                ? Math.sign(h - PHOTO.h)
                                : 0,
                    };
                    view = aim(view, keys, PHOTO, 1 / 60);
                    expect(fit(view, PHOTO)).toBeGreaterThanOrEqual(before);
                    before = fit(view, PHOTO);
                }
                expect(fits(view, PHOTO)).toBe(true);
            }
    });
    it('show the keys that lead there, until they fit', () => {
        for (const yaw of [-0.7, 0.7])
            for (const h of [0.3, 1.7]) {
                let view = { yaw: PHOTO.yaw + yaw, h };
                for (let i = 0; i < 400 && !fits(view, PHOTO); i++) {
                    const { A, D, W, S } = leads(view, PHOTO);
                    const keys = {
                        x: Number(D) - Number(A),
                        z: Number(S) - Number(W),
                    };
                    view = aim(view, keys, PHOTO, 1 / 60);
                }
                expect(fits(view, PHOTO)).toBe(true);
            }
    });
    it('want you to keep still for a moment', () => {
        expect(keep(0, true, false, 0.05).done).toBe(false);
        expect(keep(0.38, true, false, 0.05).done).toBe(true);
        expect(keep(0.38, true, true, 0.03).done).toBe(false);
        expect(keep(0.38, false, false, 0.05)).toEqual({
            held: 0,
            done: false,
        });
    });
});

describe('the case', () => {
    it('goes from the phone to the photo, the order and the prints', () => {
        let game = fresh();
        expect(partOf(game)).toBe('chat');
        for (const id of CLUSTERS.slice(0, -1).flat()) {
            expect(nextStep(game)).toBe(id);
            // Nothing else can be answered yet.
            expect(solve(game, 'report').solved).toEqual(game.solved);
            game = solve(game, id);
        }
        expect(partOf(game)).toBe('photo');
        expect(clusterOf(game)).toBeUndefined();
        expect(canAnswer(game, 'parcel')).toBe(false);
        game = match(game);
        expect(partOf(game)).toBe('compare');
        // In the order you like
        game = solve(game, 'theatre', 'parcel', 'ground');
        expect(partOf(game)).toBe('order');
        expect(finish(game).done).toBe(false);
        game = solve(game, 'request', 'strange', 'report');
        expect(partOf(game)).toBe('hook');
        expect(partOf(finish(game))).toBe('done');
    });
    it('makes the notebook call after two wrong tries', () => {
        const once = answer(fresh(), 'contact', ['pause']);
        expect(once).toMatchObject({ right: false, help: false });
        expect(answer(once.game, 'contact', ['pause']).help).toBe(true);
    });
    it('is the same after a reload', () => {
        const game = { ...solve(chatted(), 'parcel'), cuts: 2, time: 90 };
        store.save(game);
        expect(store.load()).toEqual(game);
        localStorage.setItem('bandup.journey.street.play-1', '{"v":0}');
        expect(store.load()).toEqual(fresh());
    });
});

describe('the chat', () => {
    const texts = (...args: Parameters<typeof chatOf>) =>
        chatOf(...args).map(({ text }) => text.en);
    it('has a hole in what the shop writes until you fill it', () => {
        const game = solve(fresh(), ...CLUSTERS[0]);
        expect(texts(game, false).join()).not.toContain('▒');
        const hole = chatOf(game, true).at(-1)!;
        expect(hole.text.en).toBe(
            "Please don't ▒▒▒▒▒. I'm checking your order.",
        );
        expect(hole.text.vi).toBe(stepOf('hangUp').meaning);
        const full = texts(solve(game, 'hangUp'), false);
        expect(full.filter((text) => text.startsWith("Please don't"))).toEqual([
            "Please don't hang up. I'm checking your order.",
        ]);
    });
    it('tells where the driver stood once you have the photo', () => {
        const stood = (game: Game) =>
            chatOf(game, false).find(({ key }) => key === 'stood');
        expect(stood(fresh())).toBeUndefined();
        expect(stood(chatted())?.text.vi).toContain('thùng rác xanh dương');
    });
    it('never has the same key twice', () => {
        const game = solve(match(chatted()), ...IN_PHOTO, ...CLUSTERS.at(-1)!);
        const keys = chatOf(game, true).map(({ key }) => key);
        expect(new Set(keys).size).toBe(keys.length);
    });
});

describe('the street of chapter 1', () => {
    const { place } = map;
    const boxes = [...place.boxes, ...Object.values(stacks)];
    const known = explore({ ...place, boxes });
    const reached = (spot: { x: number; z: number }) =>
        known.spots.some((each) => away(spot, each) < 0.15);

    it('lets you come to every signal, every bin and back after a reload', () => {
        for (const spot of [...resume, ...Object.values(stands)])
            expect(reached(spot), JSON.stringify(spot)).toBe(true);
        for (const { x, z, above, moves = [] } of zones)
            for (const move of [{ x: 0, z: 0 }, ...moves]) {
                const near = known.spots.some(
                    (each) =>
                        away({ x: x + move.x, z: z + move.z }, each) < 0.5,
                );
                // Onto the boxes you jump.
                expect(near || !!above).toBe(true);
            }
    });
    it('has every wrong place away from the right one', () => {
        for (const zone of zones) {
            if (!zone.fake) continue;
            const far = Math.hypot(zone.x - zone.fake.x, zone.z - zone.fake.z);
            expect(far).toBeGreaterThan(zone.fake.r + 0.9);
            expect(zone.guide && guides[zone.guide]).toBeDefined();
        }
        expect(Math.abs(bins.blue.x - bins.green.x)).toBeGreaterThan(3);
    });
});

it('has a film that is short, and time to read every line', () => {
    expect(film.map(({ picture }) => picture)).toEqual(['room', 'doorstep']);
    expect(film.reduce((sum, { seconds }) => sum + seconds, 0)).toBeLessThan(
        20,
    );
    for (const { seconds, lines, title } of film)
        lines.forEach(({ at, line }, i) =>
            expect(
                (lines[i + 1]?.at ?? title ?? seconds) - at,
                line.en,
            ).toBeGreaterThan(2),
        );
});

const STILL = { x: 0, z: 0, run: false, jump: false, use: false };
/** Plays the chapter with keys, without drawing anything. */
function play({ wrong = false, timed = true, calm = false } = {}) {
    const heard: Event[] = [];
    let run!: ParcelRun;
    const start = (game: Game) => {
        run = createRun(
            game,
            (event) => {
                heard.push(event);
                if (event.type === 'mission') run?.save();
            },
            calm,
        );
        run.timed(timed);
    };
    start(fresh());
    const toward = ({ x, z }: { x: number; z: number }) => ({
        x: Math.abs(x - run.you.x) > 0.12 ? Math.sign(x - run.you.x) : 0,
        z: Math.abs(z - run.you.z) > 0.12 ? Math.sign(z - run.you.z) : 0,
    });
    /** Round the boxes, the scooters and the stools. */
    function way(): { x: number; z: number; jump?: boolean } {
        const { cluster, middle } = run.probe();
        const to = run.part === 'photo' ? stands.blue : middle;
        const jumps = cluster === 2 && run.part === 'chat';
        if (Math.abs(run.you.x - to.x) > 1.3 || (jumps && run.you.y < 0.2)) {
            if (jumps && Math.abs(run.you.x - to.x) < 0.3)
                return { ...toward(to), jump: true };
            return toward({ x: to.x, z: 0.15 });
        }
        return toward(to);
    }
    let time = 0;
    const tried = new Set<string>();
    while (!run.done) {
        if ((time += 1 / 30) > 420)
            throw new Error(`Stuck: ${JSON.stringify(run.probe())}`);
        const { now, finder, part, game } = run;
        if (now) {
            const step = stepOf(now);
            const miss = step.pieces.find(
                (piece) =>
                    !step.answer.includes(piece) &&
                    !tried.has(`${now} ${piece}`),
            );
            if (wrong && miss) {
                tried.add(`${now} ${miss}`);
                expect(run.write(now, [miss]).right).toBe(false);
            } else expect(run.write(now, step.answer).right).toBe(true);
        } else if (part === 'compare')
            run.find(IN_PHOTO.find((id) => !game.solved.includes(id))!);
        if (
            part === 'photo' &&
            run.walk.near?.kind === 'bin' &&
            run.walk.near.id === 'blue'
        ) {
            const { yaw, h } = finder ?? PHOTO;
            run.step(
                {
                    ...STILL,
                    hold: true,
                    x:
                        Math.abs(yaw - PHOTO.yaw) > 0.02
                            ? Math.sign(yaw - PHOTO.yaw)
                            : 0,
                    z:
                        Math.abs(h - PHOTO.h) > 0.04
                            ? Math.sign(h - PHOTO.h)
                            : 0,
                },
                1 / 30,
            );
            continue;
        }
        run.step({ ...STILL, run: true, ...way() }, 1 / 30);
    }
    return { run, heard, time };
}

describe('from the first beep to the prints', () => {
    it('can be played without a mistake', () => {
        const { run, heard } = play();
        expect(run.game.missed).toEqual({});
        expect(run.game.solved).toHaveLength(steps.length);
        const types = heard.map(({ type }) => type);
        expect(types.filter((type) => type === 'strike')).toHaveLength(5);
        expect(types.indexOf('prints')).toBeLessThan(types.indexOf('over'));
        expect(store.load().done).toBe(true);
        expect(run.goal).toBeUndefined();
    });
    it('can be played with every mistake there is', () => {
        const { run } = play({ wrong: true });
        for (const { id, pieces } of steps)
            expect(run.game.missed[id], id).toBe(pieces.length - 1);
        expect(run.done).toBe(true);
    });
    it('can be played without a time limit, and with less motion', () => {
        const { run, heard } = play({ timed: false, calm: true });
        expect(run.done).toBe(true);
        expect(run.sky).toBeUndefined();
        expect(
            heard.some(
                (event) => event.type === 'effect' && event.name === 'low',
            ),
        ).toBe(false);
    });
    it('goes on from every part after a reload', () => {
        const all = steps.map(({ id }) => id);
        for (let n = 0; n <= all.length; n++) {
            let game = fresh();
            for (const id of all.slice(0, n)) {
                if (id === 'parcel') game = match(game);
                game = solve(game, id);
            }
            const run = createRun(game, () => {});
            for (let i = 0; i < 90; i++) run.step(STILL, 1 / 30);
            expect(run.part).toBe(partOf(game));
            if (run.part !== 'hook') expect(run.goal, run.part).toBeDefined();
            expect(run.isNew).toBe(!n);
        }
    });
});
