// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRandom } from '@/features/town/engine/random';
import { FOX_READS } from '@/features/journey/data/culprit';
import {
    fresh as newGame,
    load as loadProgress,
    save,
} from '@/features/journey/logic/progress';
import { SUSPECTS, type Suspect } from '@/features/journey/data/types';
import { away, type Spot } from '@/features/journey/street/logic/spot';
import {
    AT_DOOR,
    behind,
    FACING,
    PEOPLE,
    PRESENT,
    PUPPETS,
    RAIL,
    ropeOf,
    ROWS,
    STANDS,
    WAYS,
} from '@/features/journey/street/play-boss/data/map';
import {
    forks,
    questionOf,
    type ProofId,
    type Way,
} from '@/features/journey/street/play-boss/data/talk';
import {
    createRun,
    type Event,
} from '@/features/journey/street/play-boss/engine/run';
import {
    fresh,
    load,
    store,
} from '@/features/journey/street/play-boss/logic/boss';
import { LIGHT } from '@/features/journey/street/play-boss/logic/lights';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const DT = 1 / 30;
const IDLE = { x: 0, z: 0, run: false, jump: false, use: false, hold: false };
/** Over the steps, through the doors and up to the roof. */
const ROUTE: readonly (readonly Spot[])[] = [
    [
        { x: 32, z: 5 },
        { x: 32, z: 10.8 },
        { x: 42, z: 10.8 },
    ],
    [{ x: 49, z: 2 }],
    [{ x: 55, z: -5 }],
    [
        { x: 47, z: -9.5 },
        { x: 46.6, z: -11.4 },
    ],
];
const INTO: Partial<Record<Way, readonly Spot[]>> = {
    blueCurtain: [
        { x: 44, z: 9 },
        { x: 44, z: 6.6 },
    ],
    redCurtain: [
        { x: 49, z: 9 },
        { x: 49, z: 6 },
    ],
    redDoor: [
        { x: 54, z: 9 },
        { x: 54, z: 6.6 },
    ],
    stairs: [{ x: 45, z: -2 }],
    arch: [
        { x: 55, z: -3 },
        { x: 55, z: -5 },
    ],
    piano: [{ x: 45, z: -11.2 }],
    drums: [
        { x: 52, z: -9 },
        { x: 52, z: -11.7 },
        { x: 50.3, z: -11.8 },
    ],
    bass: [
        { x: 53.6, z: -9 },
        { x: 53.8, z: -11.8 },
        { x: 55, z: -11.8 },
    ],
};

/** Plays with keys only, like a person: everything it knows it reads from the run. */
function player(culprit: Suspect) {
    const events: Event[] = [];
    let quiet = 0;
    const start = () =>
        createRun(
            load(),
            (event) => {
                events.push(event);
                if (event.type === 'say') {
                    quiet = event.lines.length * 2;
                    run?.talks(true);
                }
                if (event.type === 'mission') run.save();
            },
            createRandom(3),
        );
    let run: ReturnType<typeof start>;
    save(newGame(culprit));
    run = start();
    const me = {
        get run() {
            return run;
        },
        events,
        said: (words: string) =>
            events.some(
                (event) =>
                    event.type === 'say' &&
                    event.lines.some(({ en }) => en.includes(words)),
            ),
        /** The page is loaded again. */
        reload() {
            quiet = 0;
            run = start();
        },
        step(keys: Partial<typeof IDLE> = {}) {
            if (quiet > 0) {
                quiet -= DT;
                if (quiet <= 0) run.talks(false);
            }
            // Reads what the card wants, and is ready.
            run.duel.go();
            run.step({ ...IDLE, ...keys }, DT);
        },
        until(
            done: () => unknown,
            keys: () => Partial<typeof IDLE> = () => ({}),
            most = 60,
        ) {
            for (let t = 0; t < most; t += DT) {
                if (done()) return;
                me.step(keys());
            }
            throw new Error(`Stuck: ${JSON.stringify(run.probe())}`);
        },
        towards: (to: Spot) => ({
            x: Math.sign(Math.round((to.x - run.you.x) * 6)),
            z: Math.sign(Math.round((to.z - run.you.z) * 6)),
            run: away(run.you, to) > 0.8,
            // Over whatever lies on the floor
            jump: run.game.stage === 'chase',
        }),
        go(to: Spot, near = 0.25) {
            me.until(
                () => away(run.you, to) < near,
                () => me.towards(to),
            );
        },
        use() {
            me.step({ use: true });
            me.step();
        },
        say(pieces: readonly string[]) {
            expect(run.asking).toBeDefined();
            return run.answer(pieces)!.right;
        },
        answer() {
            const question = questionOf(culprit, run.asking!);
            expect(me.say(question.answer)).toBe(true);
        },
        door() {
            me.go(AT_DOOR, 0.6);
            me.use();
            me.answer();
            me.go({ x: 3, z: 5.4 });
            me.go({ x: 3, z: 3.2 });
        },
        /** Waits for the lamps, and goes to the other side when he says so. */
        sneak() {
            for (const row of ROWS) {
                const to = behind(row[0]);
                me.until(
                    () => away(run.you, to) < 0.3 || run.game.stage === 'duel',
                    () => me.careful(to),
                    160,
                );
            }
            me.until(
                () => run.game.stage === 'duel',
                () =>
                    me.careful(
                        run.you.x < 21.5 ? { x: 22, z: -1 } : { x: 25, z: 0 },
                    ),
                160,
            );
        },
        careful(to: Spot) {
            const { lamps, hidden, search } = run.sneak;
            const row = ROWS[search.row] ?? [];
            const mine = row.findIndex(
                (hide) => away(behind(hide), run.you) < 1,
            );
            const looks = search.phase === 'warn' || search.phase === 'looks';
            if (mine >= 0 && looks && search.at === mine)
                return me.towards(behind(row[1 - mine]));
            // He looks at the other one: that is the moment.
            const goes = mine >= 0 && search.phase === 'looks';
            if (mine >= 0 && !goes) return {};
            // In the middle of the way to the other side
            if (looks && !hidden && run.you.x < behind(row[0]).x + 0.4)
                return me.towards(behind(row[1 - search.at]));
            const way = me.towards(to);
            const ahead = {
                x: run.you.x + way.x * 2.2,
                z: run.you.z + way.z * 0.8,
            };
            const near = lamps.some(
                (lamp) =>
                    away(lamp, ahead) < LIGHT + 0.6 ||
                    away(lamp, run.you) < LIGHT + 0.5,
            );
            return hidden && near && !goes ? {} : way;
        },
        pull(part: number) {
            me.until(() => run.duel.phase === 'play' && run.duel.isDown(part));
            me.until(
                () => run.walk.near?.id === `rope-${part}`,
                () => me.towards(ropeOf(part)),
            );
            me.use();
        },
        light(who: Suspect) {
            me.until(() => run.duel.phase === 'play' && run.game.round === 2);
            const { x } = PEOPLE[who];
            for (let tries = 0; tries < 9; tries++) {
                const side = Math.sign(x - run.duel.lamp);
                const left = () => (x - run.duel.lamp) * side;
                if (left() < 0.5) return;
                me.go({ x: run.duel.lamp - side * 0.7, z: 1.8 });
                me.go({ x: run.duel.lamp - side * 0.7, z: RAIL.z });
                // Until it is there, or you have walked past it
                me.until(
                    () =>
                        left() < 0.2 ||
                        (run.you.x - run.duel.lamp) * side > 0.3,
                    () => ({ x: side, run: true }),
                );
            }
        },
        throwIn(id: ProofId, who: Suspect) {
            me.light(who);
            const lost = run.game.lost;
            const { shown, shields } = run.game;
            me.until(
                () =>
                    run.game.shown !== shown ||
                    run.game.shields !== shields ||
                    run.game.round === 3 ||
                    run.game.lost > lost,
                () => {
                    if (run.duel.phase === 'play' && run.duel.lit !== who)
                        me.light(who);
                    const near = run.walk.near;
                    if (run.duel.holding !== id)
                        return near?.id === id
                            ? { use: true }
                            : me.towards(STANDS[id]);
                    if (near?.kind === 'throw') return { use: true };
                    // Around the lamp, not into it
                    const { x } = PEOPLE[who];
                    if (run.you.z < 0.3)
                        return me.towards({ x: x + 0.5, z: -0.2 });
                    const past = run.duel.lamp + 0.8;
                    return me.towards({
                        x: past,
                        z: Math.abs(run.you.x - past) > 0.2 ? 1.8 : 0,
                    });
                },
            );
        },
        chase(wrong = false) {
            for (const [i, { right, wrong: ways }] of forks.entries()) {
                if (run.game.fork === i)
                    for (const spot of ROUTE[i]) me.go(spot, 0.5);
                for (const way of wrong ? ways : []) {
                    const before = run.game.detours;
                    for (const spot of INTO[way]!) me.go(spot, 0.5);
                    expect(run.game.detours).toBe(before + 1);
                    expect(run.chase.puppet?.way).toBe(way);
                    expect(away(PUPPETS[way]!, run.you)).toBeLessThan(5);
                    for (const spot of INTO[way]!.toReversed())
                        me.go(spot, 0.5);
                    // He is there to laugh at you.
                    me.until(
                        () => run.chase.hides,
                        () => me.towards(run.fox),
                    );
                    for (const spot of ROUTE[i].slice(-1)) me.go(spot, 0.6);
                }
                for (const spot of INTO[right]!) me.go(spot, 0.5);
                expect(run.game.fork).toBe(i + 1);
            }
            for (const spot of [
                { x: 42.6, z: -11.2 },
                { x: 36, z: -11.2 },
                FACING,
            ])
                me.until(
                    () => away(run.you, spot) < 0.6 || run.asking,
                    () => me.towards(spot),
                );
            expect(run.asking).toBe('tell');
        },
        party() {
            me.until(() => run.finale.now === 'party');
            me.until(
                () => run.walk.near?.kind === 'present',
                () => me.towards({ x: 32, z: PRESENT.z + 1 }),
            );
            me.until(
                () => run.game.opened === 1,
                () => ({ hold: true }),
            );
            me.until(() => run.walk.near?.kind === 'tin');
            me.use();
            expect(run.game.opened).toBe(2);
            me.until(() => run.done);
        },
    };
    return me;
}

describe.each(SUSPECTS)('when it was %s', (culprit) => {
    it('plays from the back door to the last card with keys only', () => {
        const me = player(culprit);
        expect(me.run.isNew).toBe(true);
        me.door();
        me.sneak();
        me.pull(FOX_READS[culprit].answer);
        me.until(() => me.run.game.round === 2);
        me.throwIn('camera', culprit);
        me.throwIn('paper', culprit);
        me.until(() => me.run.asking === 'clear');
        expect(me.run.duel.falls.list).toEqual([]);
        me.answer();
        me.until(() => !me.run.chase.shocked);
        me.chase();
        me.answer();
        expect(me.said('You could have just told me!')).toBe(true);
        me.party();
        expect(me.events.at(-1)).toEqual({ type: 'over' });
        expect(me.run.game).toMatchObject({
            stage: 'done',
            lost: 0,
            detours: 0,
            missed: {},
            solved: ['door', 'clear', 'tell'],
        });
    });
});

describe('losing', () => {
    const into = (round: 1 | 2 | 3) => {
        const me = player('hoa');
        store.save({ ...load(), stage: 'duel', round });
        me.reload();
        return me;
    };
    /** The curtain is up again, in the same round. */
    const isBack = (
        me: ReturnType<typeof player>,
        round: number,
        page: number,
    ) => {
        expect(me.said('Curtain!')).toBe(true);
        expect(me.run.duel.phase).toBe('lost');
        expect(me.run.busy).toBe(true);
        me.until(() => me.run.duel.curtain === 1);
        me.until(() => me.events.some(({ type }) => type === 'lost'));
        expect(me.events).toContainEqual({ type: 'lost', page });
        expect(me.run.game).toMatchObject({ round, shields: 3, lost: 1 });
        me.until(() => me.run.duel.curtain === 0);
    };

    it('in round 1 begins round 1 again', () => {
        const me = into(1);
        for (const part of [0, 1, 3]) me.pull(part);
        isBack(me, 1, 1);
        me.pull(FOX_READS.hoa.answer);
        expect(me.run.game.round).toBe(2);
    });
    it('in round 2 begins round 2 again', () => {
        const me = into(2);
        me.throwIn('note', 'hoa');
        me.throwIn('shoes', 'hoa');
        me.throwIn('paper', 'tu');
        expect(me.said('Read my gate book!')).toBe(true);
        isBack(me, 2, 2);
        me.throwIn('paper', 'hoa');
        me.throwIn('camera', 'hoa');
        expect(me.run.game.round).toBe(3);
    });
    it('in round 3 begins round 3 again', () => {
        const me = into(3);
        me.until(() => me.run.asking);
        for (const verb of ['must have been', "can't be", 'must have been'])
            expect(me.say(['Nam', verb, 'at the door at 8:12'])).toBe(false);
        isBack(me, 3, 2);
        me.until(() => me.run.asking);
        me.answer();
        expect(me.run.game.stage).toBe('chase');
    });
});

it('lets the lamp click in front of each of them, and throws over it', () => {
    const me = player('nam');
    store.save({ ...load(), stage: 'duel', round: 2 });
    me.reload();
    me.until(() => me.run.duel.phase === 'play');
    me.go({ x: RAIL.start - 0.7, z: 1.8 });
    me.go({ x: RAIL.start - 0.7, z: RAIL.z });
    me.until(
        () => me.run.duel.lamp === PEOPLE.nam.x,
        () => ({ x: 1, run: true }),
    );
    // Brushing past it does not move it.
    for (let t = 0; t < 0.3; t += DT) me.step({ x: 1 });
    expect(me.run.duel.lit).toBe('nam');
    me.until(
        () => me.run.duel.holding === 'paper',
        () =>
            me.run.walk.near?.id === 'paper'
                ? { use: true }
                : me.towards(STANDS.paper),
    );
    me.until(
        () => me.run.walk.near?.kind === 'throw',
        () => me.towards({ x: 28.3, z: 1.2 }),
    );
    expect(me.run.you.z).toBeGreaterThan(RAIL.z);
    me.use();
    expect(me.run.game.shown).toEqual(['paper']);
});

it('only makes you dizzy when something falls on you', () => {
    const me = player('tu');
    store.save({ ...load(), stage: 'duel', round: 3 });
    me.reload();
    me.until(() => me.events.some(({ type }) => type === 'dizzy'));
    const { x } = me.run.you;
    me.step({ x: 1, run: true });
    expect(me.run.you.x).toBeCloseTo(x, 1);
    expect(me.run.game.shields).toBe(3);
});

it('ends every wrong way at a puppet, and lets you out again', () => {
    const me = player('tu');
    store.save({ ...load(), stage: 'chase' });
    me.reload();
    me.chase(true);
    expect(me.run.game).toMatchObject({ stage: 'tell', detours: 5 });
});

it('asks without a limit when you want it so, and punishes slowness only once', () => {
    const me = player('tu');
    store.save({ ...load(), stage: 'tell' });
    me.reload();
    me.until(() => me.said('Tick-tock'));
    expect(me.run.limit).toBeUndefined();
    const { length } = me.events;
    for (let t = 0; t < 40; t += DT) me.step();
    expect(me.events).toHaveLength(length);
    me.reload();
    me.run.timed(false);
    for (let t = 0; t < 40; t += DT) me.step();
    expect(me.events).toHaveLength(length);
});

it('goes back to the last thing you hid behind when a lamp finds you', () => {
    const me = player('nam');
    me.door();
    me.until(
        () => me.run.sneak.hidden,
        () => me.towards(behind(ROWS[0][0])),
    );
    me.until(
        () => me.run.sneak.caught,
        () => me.towards({ x: 10, z: -1.6 }),
        20,
    );
    me.until(() => !me.run.sneak.caught);
    expect(away(me.run.you, behind(ROWS[0][0]))).toBeLessThan(0.1);
    expect(me.run.game).toMatchObject({ seen: 1, shields: 3 });
});

it('goes on from every stage after a reload', () => {
    const me = player('hoa');
    const at = (more: object) => {
        store.save({ ...load(), ...more });
        me.reload();
        for (let t = 0; t < 3; t += DT) me.step();
        return me.run;
    };
    expect(at({ stage: 'sneak', hide: 2 }).you.x).toBeCloseTo(12.4, 1);
    expect(
        at({ stage: 'duel', round: 2, shown: ['camera'] }).game.shown,
    ).toEqual(['camera']);
    expect(at({ stage: 'chase', fork: 2 }).walk.near).toBeUndefined();
    expect(at({ stage: 'chase', fork: 3 }).you.y).toBeLessThan(1);
    expect(at({ stage: 'tell' }).asking).toBe('tell');
    me.answer();
    at({});
    me.party();
});

it('plays without a saved culprit, and keeps the one it drew', () => {
    localStorage.clear();
    const game = load();
    expect(SUSPECTS).toContain(game.culprit);
    expect(loadProgress().culprit).toBe(game.culprit);
    store.save(game);
    expect(load().culprit).toBe(game.culprit);
    expect(WAYS.piano).toBeDefined();
});

it('lets Bu say who it was before anybody answers', () => {
    save(newGame('hoa'));
    store.save({ ...load(), stage: 'tell' });
    const heard: string[][] = [];
    const run = createRun(load(), (event) => {
        if (event.type === 'say') heard.push(event.lines.map(({ en }) => en));
    });
    run.answer(questionOf('hoa', 'tell').answer);
    // Lines that come in two parts cut each other off.
    expect(heard).toHaveLength(1);
    expect(heard[0][0]).toBe('Ms. Hoa must have taken the parcel.');
    expect(heard[0].length).toBeGreaterThan(2);
});

it('tells what a card wants, and drops nothing while you listen to the first', () => {
    const game = { ...fresh('tu'), stage: 'duel' as const };
    const run = createRun(game, () => {}, createRandom(3));
    const wait = (seconds: number) => {
        for (let time = 0; time < seconds; time += DT) run.step(IDLE, DT);
    };
    wait(5);
    expect(run.duel.phase).toBe('rules');
    expect(run.busy).toBe(true);
    expect(run.duel.part).toBeUndefined();
    run.duel.go();
    wait(12);
    expect(run.duel.phase).toBe('play');
    expect(run.duel.part).toBeDefined();
    expect(run.duel.falls.list).toHaveLength(0);
});
