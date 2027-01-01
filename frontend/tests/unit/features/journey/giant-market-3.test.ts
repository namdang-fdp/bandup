// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    AT,
    map,
    POTS,
    STAIRS,
    TABLE,
    WAYS,
} from '@/features/journey/worlds/giant-market/play-3/map';
import {
    createRun,
    fresh,
    HEN,
    store,
    type Tiny,
} from '@/features/journey/worlds/giant-market/play-3/run';
import {
    ALL,
    CARDS,
    turnings,
    type Turning,
} from '@/features/journey/worlds/giant-market/play-3/talk';
import { rightOf } from '@/features/journey/worlds/giant-market/kit/task';
import { explore, squeezes } from '../town/map-checks';
import { checkTask, createBot } from './giant-market-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

function play(saved: Partial<Tiny> = {}) {
    store.save({ ...fresh(), ...saved });
    const bot = createBot(map, (emit) => createRun(store.load(), emit));
    const at = () => bot.run.tale.game.at;
    const look = () => void (bot.more = bot.run.probe().solid);
    /** Runs into that way, or hides in that pot. */
    const take = (way: string) => {
        bot.until(() => !!bot.run.turning && !bot.run.busy);
        const n = bot.count('judged');
        const taken = () => bot.count('judged') > n;
        if (way in POTS) {
            const { x, z } = POTS[way as keyof typeof POTS];
            bot.walk(
                { x: x - 1.9, z },
                0.2,
                () => bot.run.walk.near?.id === way,
            );
            bot.step({ use: true });
            bot.step();
        } else {
            const [x0, x1, z0, z1] = WAYS[way];
            bot.walk({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 }, 0.4, taken);
        }
        bot.until(taken, undefined, 2);
    };
    const parts: Record<string, () => void> = {
        cross() {
            bot.until(() => !bot.run.busy && !!bot.run.mark);
            look();
            bot.use('spoon');
            bot.right('G1');
            bot.until(() => !bot.run.busy);
            look();
            bot.walk(AT.bridge, 0.3);
        },
        table() {
            bot.until(() => !bot.run.busy);
            look();
            bot.use('mushroom', AT.mushroom);
            bot.right('G2');
            bot.until(() => !bot.run.busy);
            look();
            bot.walk(AT.tableEast, 1.1, () => at() !== 'table');
        },
        path() {
            look();
            take('narrow');
        },
        teapot() {
            if (bot.run.walk.you.x < AT.nests.teapot.x)
                bot.walk(AT.nests.teapot, 0.5);
            take('pot15');
        },
        stairs: () => take('blue'),
        corner() {
            bot.right('G3');
            bot.until(() => !bot.run.busy && !!bot.run.mark);
            bot.use('door');
        },
        tailor: () => bot.right('G4'),
        card() {
            bot.until(() => bot.run.cards);
            bot.run.take(1);
            bot.right('cardMarket');
        },
        hook: () => undefined,
    };
    const part = (id: string) => {
        bot.until(() => at() === id);
        parts[id]();
        bot.until(() => at() !== id);
    };
    return { bot, at, part, parts, take };
}
const STAGES = [
    'cross',
    'table',
    'path',
    'teapot',
    'stairs',
    'corner',
    'tailor',
    'card',
    'hook',
];

describe('the place', () => {
    it('has no gap to get stuck in', () => {
        const open = explore(map.place);
        expect(squeezes(map.place, open)).toEqual([]);
    });
});

describe('the answers of chapter 3', () => {
    it.each(ALL.map((task) => [task.id, task] as const))(
        'has a reason for everything you can answer to %s',
        (_, task) => checkTask(task),
    );
});

describe('chapter 3', () => {
    it('can be finished, and stays finished', () => {
        const { bot, at, part } = play();
        for (const id of STAGES) part(id);
        expect(at()).toBe('done');
        expect(bot.count('over')).toBe(1);
        expect(bot.run.tale.game.missed).toEqual({});
        expect(bot.run.tale.game.said.cardMarket).toBe(
            'This market is as noisy as my school.',
        );
        bot.reload();
        expect(at()).toBe('done');
        expect(bot.run.shot).toBeDefined();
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

    it('makes a bridge only of the right sentence', () => {
        const { bot } = play();
        bot.until(() => !bot.run.busy && !!bot.run.mark);
        bot.use('spoon');
        bot.say(['make', 'the gap', 'longer', 'than', 'the spoon']);
        bot.wait(1);
        expect(bot.run.wider).toBe(1);
        bot.say(['make', 'the spoon', 'more long', 'than', 'the gap']);
        expect(bot.run.bubbles).toBeLessThan(0.1);
        expect(bot.run.tale.task?.id).toBe('G1');
        bot.right('G1');
        bot.until(() => !bot.run.busy);
        expect(bot.run.wider).toBe(0);
    });

    it('lets you lower the table too', () => {
        const { bot, at } = play({ at: 'table' });
        bot.until(() => !bot.run.busy);
        bot.more = bot.run.probe().solid;
        bot.use('mushroom', AT.mushroom);
        bot.say(['make', 'the table', 'as high as', 'the mushroom']);
        bot.until(() => !bot.run.busy);
        expect(bot.run.high.table).toBeLessThan(2);
        bot.more = bot.run.probe().solid;
        bot.walk(AT.tableEast, 1.1, () => at() !== 'table');
        bot.until(() => at() === 'path' && !!bot.run.turning);
        expect(bot.run.high.table).toBe(TABLE.high);
    });

    const wrong = Object.entries(turnings).flatMap(
        ([id, turning]: [string, Turning]) =>
            Object.keys(turning.wrong).map((way) => [id, way] as const),
    );
    it.each(wrong)(
        'at the %s, %s brings you back to the nest, and you go on',
        (id, way) => {
            const { bot, at, take } = play({ at: id });
            take(way);
            expect(bot.run.tale.verdict).toMatchObject({ right: false });
            bot.until(() => !!bot.run.turning && !bot.run.busy);
            const nest = AT.nests[id as keyof typeof AT.nests];
            expect(bot.run.walk.you.x).toBeCloseTo(nest.x, 0);
            expect(at()).toBe(id);
            take(turnings[id as keyof typeof turnings].right);
            bot.until(() => at() !== id);
        },
    );

    it('carries you back when you only stand there, and never without a limit', () => {
        const { bot } = play({ at: 'stairs' });
        bot.until(() => !!bot.run.turning);
        bot.until(() => !bot.run.turning, undefined, 40);
        bot.until(() => !!bot.run.turning && !bot.run.busy);
        expect(bot.run.walk.you.x).toBeCloseTo(AT.nests.stairs.x, 0);
        const other = play({ at: 'stairs' }).bot;
        other.run.timed(false);
        other.until(() => !!other.run.turning);
        other.wait(40);
        expect(other.run.turning).toBeDefined();
    });

    it('sits on you when the time is over, and lets you try without a limit', () => {
        const { bot, at } = play({ at: 'corner' });
        bot.until(() => !!bot.run.tale.task);
        expect(bot.run.tale.limit?.total).toBe(25);
        bot.wait(26);
        expect(bot.run.sits).toBe(true);
        bot.wait(30);
        expect(bot.run.tale.limit).toBeUndefined();
        bot.say(['make', 'the egg', 'smaller', 'than', 'the hen']);
        expect(bot.run.hen?.size).toBeCloseTo(HEN);
        bot.right('G3');
        bot.until(() => !bot.run.busy);
        bot.wait(1);
        expect(bot.run.sits).toBe(false);
        expect(bot.run.hen?.size).toBeLessThan(1.2);
        expect(at()).toBe('corner');
    });

    it('bumps your head when you are taller than before', () => {
        const { bot, at } = play({ at: 'tailor' });
        bot.until(() => !!bot.run.tale.task);
        bot.say(['make', 'us', 'taller than', 'before']);
        expect(bot.run.walk.you.x).toBeCloseTo(AT.attic.x);
        bot.wait(5);
        expect(bot.run.walk.you.x).toBeCloseTo(AT.desk.x);
        bot.right('G4');
        bot.until(() => at() === 'card');
    });

    it.each(CARDS.map((task, i) => [task.id, i] as const))(
        'writes the postcard %s',
        (id, i) => {
            const { bot, at } = play({ at: 'card' });
            bot.until(() => bot.run.cards);
            bot.run.take(i);
            bot.until(() => !!bot.run.tale.task);
            // The picture is kept.
            bot.reload();
            bot.until(() => !!bot.run.tale.task);
            expect(bot.run.tale.task?.id).toBe(id);
            bot.say(rightOf(CARDS[i]));
            expect(bot.run.posted).toMatch(/\.$/);
            bot.until(() => at() === 'hook');
        },
    );

    it('has stairs that lead up', () => {
        const { bot, at } = play({ at: 'stairs' });
        bot.until(() => !!bot.run.turning && !bot.run.busy);
        const { x0, z0, z1 } = STAIRS.blue;
        bot.walk({ x: x0, z: (z0 + z1) / 2 }, 0.3);
        bot.until(() => at() === 'corner', { x: 1, run: true }, 10);
        bot.wait(0.5);
        expect(bot.run.walk.you.y).toBeGreaterThan(1.9);
    });
});
