// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BOWL, map } from '@/features/journey/worlds/giant-market/play-1/map';
import {
    createRun,
    fresh,
    reachOf,
    store,
    type Bakery,
} from '@/features/journey/worlds/giant-market/play-1/run';
import { ALL, tasks } from '@/features/journey/worlds/giant-market/play-1/talk';
import { explore, squeezes } from '../town/map-checks';
import { checkTask, createBot } from './giant-market-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

function play(saved: Partial<Bakery> = {}) {
    store.save({ ...fresh(), ...saved });
    const bot = createBot(map, (emit) => createRun(store.load(), emit));
    bot.blocked = ({ x, z }) =>
        bot.run.dough > 0 &&
        !bot.run.tale.passed('garlic') &&
        Math.hypot(x - BOWL.x, z - BOWL.z) < reachOf(bot.run.dough) + 0.2;
    const at = () => bot.run.tale.game.at;
    /** What you do in each stage. */
    const parts: Record<string, () => void> = {
        meet: () => bot.use('phuc'),
        flour() {
            bot.use('phuc');
            bot.right('G1');
            bot.use('raise');
            bot.right('flour');
            bot.use('bowl', undefined, reachOf(bot.run.dough) + 0.8);
        },
        eggs() {
            bot.use('phuc');
            bot.right('G2');
            bot.use('raise');
            bot.right('eggs');
            bot.use('bowl', undefined, reachOf(bot.run.dough) + 0.8);
        },
        milk() {
            bot.use('raise');
            bot.right('G3');
            bot.use('bowl', undefined, reachOf(bot.run.dough) + 0.8);
        },
        salt() {
            bot.use('raise', undefined, reachOf(bot.run.dough) + 0.8);
            bot.right('G4');
        },
        bananas() {
            bot.use('nga');
            bot.right('G5');
            bot.use('bananas');
            bot.use('bowl', undefined, reachOf(bot.run.dough) + 0.8);
        },
        garlic: () => bot.right('G6'),
        push() {
            bot.until(() => !!bot.run.mark);
            bot.walk({ x: BOWL.x, z: BOWL.z + 1.1 }, 0.3);
            bot.until(() => at() !== 'push', { z: -1 });
        },
        list() {
            bot.use('phuc');
            for (const id of ['listMilk', 'listEggs', 'listSalt'])
                bot.right(id);
        },
        hook: () => undefined,
    };
    const part = (id: string) => {
        bot.until(() => at() === id);
        parts[id]();
        bot.until(() => at() !== id);
    };
    return { bot, at, part, parts };
}
const STAGES = [
    'meet',
    'flour',
    'eggs',
    'milk',
    'salt',
    'bananas',
    'garlic',
    'push',
    'list',
    'hook',
];

describe('the place', () => {
    it('has no way out and no gap to get stuck in', () => {
        const open = explore(map.place);
        expect(open.escape).toBeUndefined();
        expect(squeezes(map.place, open)).toEqual([]);
    });
});

describe('the answers of chapter 1', () => {
    it.each(ALL.map((task) => [task.id, task] as const))(
        'has a reason for everything you can answer to %s',
        (_, task) => checkTask(task),
    );
});

describe('chapter 1', () => {
    it('can be finished, and stays finished', () => {
        const { bot, at, part } = play();
        for (const id of STAGES) part(id);
        expect(at()).toBe('done');
        expect(bot.run.done).toBe(true);
        expect(bot.count('over')).toBe(1);
        expect(bot.run.tale.game.missed).toEqual({});
        expect(bot.run.tale.game.said.G6).toBe("We don't need any garlic.");
        bot.reload();
        expect(at()).toBe('done');
        expect(bot.run.shot).toBeDefined();
        bot.wait(1);
    });

    it('goes on where you were after a reload, in every stage', () => {
        const { bot, at, part, parts } = play();
        for (const id of STAGES) {
            bot.until(() => at() === id);
            // Half of it does not count
            if (id === 'flour') {
                bot.use('phuc');
                bot.right('G1');
            }
            bot.reload();
            expect(at()).toBe(id);
            part(id);
        }
        expect(Object.keys(parts)).toEqual(STAGES);
        expect(at()).toBe('done');
    });

    it('lets the dough grow after a wrong answer, and shows what you said', () => {
        const { bot } = play({ at: 'flour' });
        bot.use('phuc');
        bot.until(() => !!bot.run.tale.task);
        const before = bot.run.dough;
        bot.say(['how many', 'flour', 'do you need']);
        expect(bot.run.dough).toBeGreaterThan(before);
        expect(bot.run.tale.verdict).toMatchObject({
            right: false,
            said: 'How many flour do you need?',
        });
        expect(bot.run.tale.task).toBe(tasks.G1);
        // Good English costs nothing.
        const now = bot.run.dough;
        bot.say(['do you need', 'flour']);
        expect(bot.run.dough).toBe(now);
        expect(bot.run.tale.game.missed).toEqual({ G1: 1 });
        bot.say(['how many', 'do you need', 'flour']);
        expect(bot.events.at(-1)).toBeDefined();
        expect(
            bot.events.filter((event) => event.type === 'help'),
        ).toContainEqual({ type: 'help', page: 0 });
        bot.right('G1');
        bot.use('raise');
        bot.say(['a flour']);
        expect(bot.run.made?.what).toBe('flower');
        bot.right('flour');
        bot.until(() => bot.run.carries === 'flour');
    });

    it('throws everybody out when the dough is at the door, and goes on', () => {
        const { bot, at } = play({ at: 'milk', dough: 0.995 });
        bot.until(() => bot.count('burst') === 1);
        bot.until(() => bot.run.dough < 0.6 && !bot.run.busy);
        expect(at()).toBe('milk');
        expect(bot.run.walk.you.z).toBeGreaterThan(-2.4);
        bot.use('raise');
        bot.right('G3');
        bot.use('bowl', undefined, reachOf(bot.run.dough) + 0.8);
        bot.until(() => at() === 'salt');
    });

    it('stands still while you think, and without a limit', () => {
        const { bot } = play({ at: 'flour' });
        bot.use('phuc');
        bot.until(() => !!bot.run.tale.task);
        const before = bot.run.dough;
        bot.wait(20);
        expect(bot.run.dough).toBe(before);
        const other = play({ at: 'flour' });
        other.bot.run.timed(false);
        other.bot.wait(20);
        expect(other.bot.run.dough).toBeCloseTo(0.34);
    });
});
