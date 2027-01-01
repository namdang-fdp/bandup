// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AT, map } from '@/features/journey/worlds/giant-market/play-4/map';
import {
    createRun,
    fresh,
    ROOF,
    store,
    type Falling,
} from '@/features/journey/worlds/giant-market/play-4/run';
import { ALL, notes } from '@/features/journey/worlds/giant-market/play-4/talk';
import { explore, squeezes } from '../town/map-checks';
import { checkTask, createBot } from './giant-market-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

function play(saved: Partial<Falling> = {}) {
    store.save({ ...fresh(), ...saved });
    const bot = createBot(map, (emit) => createRun(store.load(), emit));
    const at = () => bot.run.tale.game.at;
    const look = () => void (bot.more = bot.run.probe().solid);
    /** Goes to one of the things that were brought back. */
    const take = (item: 'shoes' | 'scarf' | 'button') => {
        bot.until(() => !!bot.run.note && !bot.run.busy);
        look();
        bot.walk(AT[`${item}At`], 0.2, () => bot.run.walk.near?.id === item);
        bot.step({ use: true });
        bot.step();
    };
    const open = (kind: string, id: string) => () => {
        bot.until(() => !bot.run.busy && !!bot.run.mark);
        look();
        bot.use(kind);
        bot.right(id);
    };
    const parts: Record<string, () => void> = {
        notes() {
            while (bot.run.tale.game.notes < notes.length) {
                const n = bot.run.tale.game.notes;
                take(notes[n].item);
                bot.until(() => bot.run.tale.game.notes > n);
            }
        },
        door: open('phuc', 'G1'),
        roof: open('nga', 'G2'),
        light: open('light', 'G3'),
        rope: open('rope', 'G4'),
        gate: open('gate', 'G5'),
        long() {
            bot.until(() => bot.run.paper);
            bot.run.close();
        },
        notice: open('notice', 'notice'),
        hook() {
            bot.until(() => !bot.run.busy && !!bot.run.mark);
            look();
            bot.use('book');
        },
    };
    const part = (id: string) => {
        bot.until(() => at() === id);
        parts[id]();
        bot.until(() => at() !== id);
    };
    return { bot, at, part, parts, take };
}
const STAGES = [
    'notes',
    'door',
    'roof',
    'light',
    'rope',
    'gate',
    'long',
    'notice',
    'hook',
];

describe('the hall with its yard', () => {
    it('has no gap to get stuck in', () => {
        const open = explore(map.place);
        expect(open.escape).toBeUndefined();
        expect(squeezes(map.place, open)).toEqual([]);
    });
});

describe('the answers of chapter 4', () => {
    it.each(ALL.map((task) => [task.id, task] as const))(
        'has a reason for everything you can answer to %s',
        (_, task) => checkTask(task),
    );
    it('has a reason for every thing you can take to a note', () => {
        for (const { item, wrong, reason } of notes) {
            expect(Object.keys(wrong)).toHaveLength(2);
            expect(wrong[item]).toBeUndefined();
            expect(reason.vi && reason.en).toBeTruthy();
        }
    });
});

describe('chapter 4', () => {
    it('can be finished, and stays finished', () => {
        const { bot, at, part } = play();
        for (const id of STAGES) part(id);
        expect(at()).toBe('done');
        expect(bot.count('over')).toBe(1);
        expect(bot.run.tale.game.missed).toEqual({});
        bot.reload();
        expect(at()).toBe('done');
        expect(bot.run.page).toBeGreaterThan(3);
        bot.wait(1);
    });

    it('goes on where you were after a reload, in every stage', () => {
        const { bot, at, part, parts } = play();
        for (const id of STAGES) {
            bot.until(() => at() === id);
            bot.wait(0.3);
            bot.reload();
            expect(at()).toBe(id);
            part(id);
        }
        expect(Object.keys(parts)).toEqual(STAGES);
        expect(at()).toBe('done');
    });

    it('keeps the notes you have found, and hides what they mean', () => {
        const { bot, take } = play();
        bot.until(() => !!bot.run.note);
        const { text } = bot.run.note!;
        expect(bot.run.hidesMeaning(text)).toBe(true);
        for (const item of ['shoes', 'button'] as const) {
            take(item);
            expect(bot.run.tale.verdict).toMatchObject({ right: false });
            expect(bot.run.tale.verdict?.meaning).toBeUndefined();
        }
        expect(bot.run.mark).toMatchObject(AT.scarfAt);
        take('scarf');
        expect(bot.run.tale.verdict).toMatchObject({
            right: true,
            meaning: text.vi,
        });
        bot.until(() => bot.run.tale.game.notes === 1);
        bot.reload();
        bot.until(() => !!bot.run.note);
        expect(bot.run.note?.id).toBe('note2');
    });

    it('brings the roof down when you say that it is low enough', () => {
        const { bot } = play({ at: 'roof', roof: 3 });
        bot.until(() => !bot.run.busy && !!bot.run.mark);
        bot.use('nga');
        bot.until(() => !!bot.run.tale.task);
        const { high } = bot.run;
        bot.say(['the roof', 'is', 'low', 'enough']);
        expect(bot.run.high).toBeCloseTo(high - 0.3, 1);
        bot.right('G2');
        expect(bot.run.high).toBeGreaterThan(high + 0.8);
    });

    it('lets you raise it again with one key, once in a minute', () => {
        const { bot } = play({ at: 'light', roof: 2.2 });
        bot.until(() => !bot.run.busy);
        const { high } = bot.run;
        expect(bot.run.again).toBe(0);
        bot.run.raise();
        expect(bot.run.high).toBeCloseTo(high + ROOF.raised, 1);
        const after = bot.run.high;
        bot.run.raise();
        expect(bot.run.high).toBe(after);
        expect(bot.run.again).toBeGreaterThan(50);
    });

    it('never lets the roof win: a carrot holds it, and it goes up again', () => {
        const { bot, at } = play({ at: 'rope', roof: 1.5 });
        bot.until(() => !!bot.run.carrot, undefined, 90);
        expect(bot.run.high).toBe(ROOF.least);
        bot.wait(39);
        expect(bot.run.carrot).toBeDefined();
        bot.wait(3);
        expect(bot.run.carrot).toBeUndefined();
        expect(bot.run.high).toBeGreaterThan(ROOF.least + 0.9);
        expect(at()).toBe('rope');
    });

    it('stands still for somebody who wants no hurry', () => {
        const { bot } = play({ at: 'rope', roof: 3 });
        bot.run.timed(false);
        const { high } = bot.run;
        bot.wait(30);
        expect(bot.run.high).toBe(high);
        expect(bot.run.drop).toBeUndefined();
    });

    it('drops a lamp where you walk, after a shadow, and it only slows you', () => {
        const { bot } = play({ at: 'light', roof: 4 });
        bot.until(() => !!bot.run.drop);
        expect(bot.run.drop!.since).toBeLessThan(0.1);
        bot.until(() => !!bot.run.drop?.hit, undefined, 20);
        const before = { ...bot.run.walk.you };
        bot.wait(1, { x: 1 });
        const slow = bot.run.walk.you.x - before.x;
        expect(slow).toBeGreaterThan(0.2);
        expect(slow).toBeLessThan(1.6);
    });
});
