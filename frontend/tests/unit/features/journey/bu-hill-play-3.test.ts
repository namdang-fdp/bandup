// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import type { Spot } from '@/features/journey/street/logic/spot';
import { verdict } from '@/features/journey/worlds/bu-hill/place/ask';
import {
    CAB,
    CLIMB,
    FOLDERS,
    LADDERS,
    REST,
} from '@/features/journey/worlds/bu-hill/play-3/data/map';
import {
    answers,
    legs,
    noises,
    said,
    type FolderId,
    type NoiseId,
} from '@/features/journey/worlds/bu-hill/play-3/data/talk';
import {
    createRun,
    type Event,
    type YardRun,
} from '@/features/journey/worlds/bu-hill/play-3/engine/run';
import {
    fresh,
    store,
    type Saved,
    type Stage,
} from '@/features/journey/worlds/bu-hill/play-3/logic/game';
import {
    calm,
    hear,
    MOST,
    watch,
    type Guard,
} from '@/features/journey/worlds/bu-hill/play-3/logic/kiki';
import { player } from './bu-hill-tools';

beforeEach(() => localStorage.clear());
const start = (part: Partial<Saved> = {}) =>
    player<Event, YardRun>((emit) =>
        createRun({ ...fresh(), time: 1, ...part }, emit, () => 0.5),
    );
type Player = ReturnType<typeof start>;
/** In small steps, so that what lies on the way is noticed. */
const walk = (p: Player, ...way: Spot[]) => {
    for (const to of way) {
        const { x, z } = p.run.walk.you;
        const n = Math.ceil(Math.hypot(to.x - x, to.z - z) / 0.15);
        for (let i = 1; i <= n; i++) {
            p.run.walk.put({
                x: x + ((to.x - x) * i) / n,
                z: z + ((to.z - z) * i) / n,
            });
            p.wait(0.05);
        }
    }
};
/** Until Kiki has just turned its back. */
const untilSafe = (p: Player) => {
    for (let i = 0; i < 400; i++) {
        const { phase, left } = p.run.guard;
        if (phase === 'preen' && left > 4.5) return;
        p.wait(0.05);
    }
    throw new Error('It never turns its back.');
};
const quiet = (p: Player) => {
    for (
        let i = 0;
        i < 80 && p.run.probe && (p.run.probe() as { cue: boolean }).cue;
        i++
    )
        p.wait(0.5);
};
const ask = (p: Player, id: NoiseId) => {
    quiet(p);
    p.wait(0.2);
    expect(p.run.walk.near).toMatchObject({ kind: 'phone', id });
    p.use();
    expect(p.run.asker.now?.id).toBe(id);
    return noises.find((each) => each.id === id)!;
};
const search = (p: Player, id: FolderId) => {
    p.run.walk.put({ x: FOLDERS[id].x, z: CAB.z + 0.4 });
    p.wait(0.1);
    untilSafe(p);
    expect(p.run.walk.near).toMatchObject({ kind: 'folder', id });
    p.wait(2, { hold: true });
};

describe('Kiki', () => {
    it('turns its back, lifts its crest, looks, and turns its back again', () => {
        let guard: Guard = calm(() => 0);
        const seen: string[] = [];
        for (let i = 0; i < 1000; i++) {
            guard = watch(guard, false, 0.05, () => 0).guard;
            if (seen.at(-1) !== guard.phase) seen.push(guard.phase);
        }
        expect(seen.slice(0, 4)).toEqual(['preen', 'alert', 'look', 'preen']);
    });
    it('notices you once in one look, and never while its back is turned', () => {
        let count = 0;
        let guard: Guard = { phase: 'look', left: 2, seen: false };
        for (let i = 0; i < 30; i++) {
            const next = watch(guard, true, 0.05, () => 0);
            count += Number(next.spotted);
            guard = next.guard;
        }
        expect(count).toBe(1);
        expect(
            watch(
                calm(() => 0),
                true,
                0.05,
                () => 0,
            ).spotted,
        ).toBe(false);
    });
    it('turns round at once when it hears something', () => {
        expect(hear(calm(() => 0))).toMatchObject({ phase: 'alert' });
        expect(hear({ phase: 'eat', left: 20, seen: false }).phase).toBe(
            'alert',
        );
    });
});

describe('the four ways', () => {
    it('are never explained before you have gone them', () => {
        for (const { id, whisper } of legs) {
            const p = start({ stage: id });
            expect(p.run.hidesMeaning(whisper)).toBe(true);
        }
        const p = start({ stage: 'door' });
        for (const { whisper } of legs)
            expect(p.run.hidesMeaning(whisper)).toBe(false);
        expect(p.run.hidesMeaning(said.folder)).toBe(true);
    });
    it('say why “over” is wrong', () => {
        const p = start();
        p.stand(CLIMB, 0.6);
        expect(p.run.walk.near?.kind).toBe('climb');
        p.use();
        expect(p.run.game).toMatchObject({ level: 1, stage: 'hole' });
        expect(p.run.notes.now?.text).toBe(legs[0].wrong);
    });
    it('say why “in front of the tanks” is wrong', () => {
        const p = start({ stage: 'tanks' });
        untilSafe(p);
        walk(
            p,
            { x: -21.5, z: 6.2 },
            { x: -22.3, z: 4.5 },
            { x: -23.5, z: 4.5 },
        );
        expect(p.run.game.level).toBeGreaterThan(0);
        expect(p.run.notes.now?.text).toBe(legs[1].wrong);
        expect(p.run.game.stage).toBe('tanks');
    });
    it('say why “next to the table” is wrong', () => {
        const p = start({ stage: 'table' });
        p.run.walk.put({ x: -28, z: 5 });
        p.wait(9);
        expect(p.run.game.level).toBeGreaterThan(0);
        expect(p.run.notes.now?.text).toBe(legs[2].wrong);
    });
    it('say why “between the ladders” is wrong', () => {
        const p = start({ stage: 'ladders' });
        untilSafe(p);
        const [a, b] = LADDERS;
        walk(p, { x: -26.2, z: 2 }, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
        expect(p.run.game.level).toBeGreaterThan(0);
        expect(p.run.notes.now?.text).toBe(legs[3].wrong);
        expect(p.run.fell).toBeDefined();
    });
});

describe('the noises of Linh', () => {
    it('take every right sentence', () => {
        for (const each of noises)
            for (const answer of [each.answer, ...(each.also ?? [])])
                expect(verdict(each, answer).right).toBe(true);
    });
    it.each([
        ['wall', ['knock', 'on', 'the wall', 'in front of', 'the truck']],
        ['wall', ['in front of', 'the truck', 'knock', 'on', 'the wall']],
        ['leave', ['ring', 'your bell', 'at the bottom of', 'the stairs']],
        ['leave', ['at the bottom of', 'the stairs', 'ring', 'your bell']],
    ] as const)('are made exactly where you say: %s, %j', (stage, pieces) => {
        const p = start({ stage, searched: ['list'] });
        ask(p, stage === 'wall' ? 'wall' : 'bell');
        expect(p.run.answer(pieces)).toMatchObject({ right: false });
        p.wait(1.5);
        expect(p.run.game).toMatchObject({ stage, level: 1 });
    });
    it('are not made when nobody understands where', () => {
        const p = start({ stage: 'bin' });
        ask(p, 'bin');
        p.run.answer(['drop', 'a stone', 'along', 'the empty bin']);
        expect(p.last()).toBe('Where? Say it again, quietly.');
        expect(p.run.game).toMatchObject({ stage: 'bin', level: 0 });
        expect(p.run.asker.now?.id).toBe('bin');
    });
});

describe('the truck', () => {
    it.each(['map', 'duck', 'news'] as const)('has only %s there', (id) => {
        const p = start({ stage: 'cab', read: true });
        search(p, id);
        expect(p.run.game.searched).toEqual([id]);
        expect(p.run.game.stage).toBe('cab');
        expect(p.run.game.level).toBe(id === 'duck' ? 1 : 0);
    });
    it('is no place to search while it looks in', () => {
        const p = start({ stage: 'cab', read: true });
        p.run.walk.put({ x: FOLDERS.map.x, z: CAB.z + 0.4 });
        for (let i = 0; i < 400 && p.run.guard.phase !== 'look'; i++)
            p.wait(0.05);
        p.wait(0.3, { hold: true });
        expect(p.run.game.level).toBe(1);
    });
    it('is easy to leave at ten past four, as the paper says', () => {
        const p = start({
            stage: 'leave',
            searched: ['list'],
            read: true,
            minute: 9.8,
        });
        p.run.walk.put({ x: CAB.x - 1.5, z: CAB.z + 0.5 });
        p.wait(0.2);
        expect(p.run.walk.near?.kind).toBe('phone');
        p.wait(4);
        expect(p.run.guard.phase).toBe('eat');
        expect(p.said().map(({ en }) => en)).toContain(said.eating.en);
        p.use();
        expect(p.run.game.stage).toBe('meet');
    });
});

describe('chapter 3', () => {
    it('sends you back to the fence after three mistakes, and keeps what you have done', () => {
        const p = start({ stage: 'ladders', level: MOST - 1 });
        p.run.walk.put({ x: -25, z: 4 });
        p.wait(9);
        expect(p.said().map(({ en }) => en)).toContain(said.who.en);
        p.wait(4);
        expect(p.run.game).toMatchObject({
            stage: 'ladders',
            level: 0,
            sent: true,
            outs: 1,
        });
        p.run.walk.put(REST.hole);
        p.wait(0.2);
        expect(p.run.walk.near?.kind).toBe('short');
        p.use();
        expect(p.run.walk.you.x).toBeCloseTo(REST.table.x);
        expect(p.run.game.sent).toBe(false);
    });

    it('can be finished, also with a reload after every step', () => {
        let p = start({ time: 0 });
        const seen: Stage[] = [];
        const reload = () => {
            p.run.save();
            const saved = store.load();
            expect(saved).toEqual(p.run.game);
            seen.push(saved.stage);
            p = player<Event, YardRun>((emit) =>
                createRun(saved, emit, () => 0.5),
            );
        };
        quiet(p);
        walk(p, { x: -19.6, z: 6.2 });
        untilSafe(p);
        walk(p, { x: -21.5, z: 6.8 });
        reload();
        untilSafe(p);
        walk(p, { x: -21.5, z: 7.3 }, { x: -27, z: 7.3 });
        reload();
        p.run.answer(ask(p, 'bin').answer);
        p.wait(1.2);
        reload();
        untilSafe(p);
        walk(p, { x: -27.4, z: 5 }, { x: -28.1, z: 3.5 });
        reload();
        quiet(p);
        untilSafe(p);
        walk(
            p,
            { x: -24, z: 3.6 },
            { x: -23.6, z: 1.2 },
            { x: -24.3, z: -1.4 },
        );
        reload();
        p.run.answer(ask(p, 'wall').answer);
        p.wait(1.2);
        reload();
        untilSafe(p);
        walk(p, { x: -24.6, z: -0.1 }, { x: -26.1, z: 0.2 });
        p.use();
        expect(p.run.reads).toBe(true);
        reload();
        untilSafe(p);
        walk(p, { x: -24.6, z: -0.1 }, { x: -26.1, z: 0.2 });
        p.use();
        reload();
        search(p, 'list');
        reload();
        p.run.answer(ask(p, 'bell').answer);
        p.wait(1.2);
        p.run.walk.put({ x: CAB.x - 1.5, z: CAB.z + 0.5 });
        p.wait(0.2);
        p.use();
        reload();
        p.wait(5);
        expect(p.run.choosing).toBe(true);
        for (const { id, reply } of answers.filter((each) => each.reply)) {
            p.run.choose(id);
            expect(p.last()).toBe(reply!.en);
            expect(p.run.game.stage).toBe('meet');
        }
        p.run.choose('list');
        reload();
        p.wait(30);
        expect(p.last()).toBe(said.open.en);
        expect(p.run.done).toBe(true);
        reload();
        expect(p.run.done).toBe(true);
        expect(seen).toEqual([
            'tanks',
            'bin',
            'table',
            'ladders',
            'wall',
            'door',
            'door',
            'cab',
            'leave',
            'meet',
            'end',
            'done',
        ]);
    });
});
