// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    map,
    WARES,
    type Ware,
} from '@/features/journey/worlds/giant-market/play-2/map';
import {
    createRun,
    fresh,
    MOST,
    store,
    type Tower,
} from '@/features/journey/worlds/giant-market/play-2/run';
import {
    ALL,
    rounds,
    type Round,
    type RoundId,
} from '@/features/journey/worlds/giant-market/play-2/talk';
import { explore, squeezes } from '../town/map-checks';
import { checkTask, createBot } from './giant-market-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const RIGHT: Record<RoundId, Ware> = {
    green: 'green2',
    drum: 'drumLeft',
    book: 'book2',
    orange: 'orange',
    bag: 'bag',
};

function play(saved: Partial<Tower> = {}) {
    store.save({ ...fresh(), ...saved });
    const bot = createBot(map, (emit) => createRun(store.load(), emit));
    const at = () => bot.run.tale.game.at;
    /** Goes to it and pulls in pulses, as the notebook says. */
    const pull = (id: Ware) => {
        bot.until(() => !!bot.run.round && !bot.run.busy);
        bot.more = bot.run.probe().solid;
        const near = () => bot.run.walk.near?.id === id;
        const { x, z } = WARES[id];
        if (!near()) bot.walk({ x, z: z + 0.6 }, 0.25, near);
        bot.until(near, undefined, 2);
        const n = bot.count('judged');
        for (let i = 0; i < 20 && bot.count('judged') === n; i++) {
            bot.until(
                () =>
                    bot.count('judged') > n ||
                    (bot.run.pull?.strain ?? 0) > 0.75,
                { hold: true },
                5,
            );
            bot.wait(0.5);
        }
        expect(bot.count('judged')).toBe(n + 1);
    };
    const parts: Record<string, () => void> = {
        meet: () => bot.use('nga'),
        rope() {
            bot.use('phuc');
            bot.right('G1');
        },
        ladder() {
            bot.use('phuc');
            bot.right('G2');
        },
        climb() {
            bot.use('ladder');
            bot.right('G3');
        },
        green: () => pull(RIGHT.green),
        drum: () => pull(RIGHT.drum),
        higher() {
            bot.until(() => !bot.run.busy && !!bot.run.mark);
            bot.walk({ x: 35.75, z: -3 }, 0.3, () => !!bot.run.busy);
            bot.right('G4');
        },
        book: () => pull(RIGHT.book),
        cat() {
            bot.more = bot.run.probe().solid;
            bot.use('cat');
            bot.right('G5');
        },
        orange() {
            bot.more = [];
            bot.use('rope');
            pull(RIGHT.orange);
        },
        bag: () => pull(RIGHT.bag),
        receipt() {
            bot.more = bot.run.probe().solid;
            bot.use('bag');
        },
        lost() {
            for (const id of ['lost1', 'lost2', 'lost3', 'lost4'])
                bot.right(id);
        },
        hook: () => undefined,
    };
    const part = (id: string) => {
        bot.until(() => at() === id);
        parts[id]();
        bot.until(() => at() !== id);
    };
    return { bot, at, part, parts, pull };
}
const STAGES = [
    'meet',
    'rope',
    'ladder',
    'climb',
    'green',
    'drum',
    'higher',
    'book',
    'cat',
    'orange',
    'bag',
    'receipt',
    'lost',
    'hook',
];

describe('the place', () => {
    it('has no way out and no gap to get stuck in', () => {
        const open = explore(map.place);
        expect(open.escape).toBeUndefined();
        expect(squeezes(map.place, open)).toEqual([]);
    });
});

describe('the answers of chapter 2', () => {
    it.each(ALL.map((task) => [task.id, task] as const))(
        'has a reason for everything you can answer to %s',
        (_, task) => checkTask(task),
    );
});

describe('chapter 2', () => {
    it('can be finished, and stays finished', () => {
        const { bot, at, part } = play();
        for (const id of STAGES) part(id);
        expect(at()).toBe('done');
        expect(bot.run.done).toBe(true);
        expect(bot.count('over')).toBe(1);
        expect(bot.run.tale.game.missed).toEqual({});
        expect(bot.count('jerk')).toBe(0);
        expect(bot.run.tale.game.took).toEqual(RIGHT);
        bot.reload();
        expect(at()).toBe('done');
        expect(bot.run.shot).toBeDefined();
        bot.wait(1);
    });

    it('goes on where you were after a reload, in every stage', () => {
        const { bot, at, part, parts } = play();
        for (const id of STAGES) {
            bot.until(() => at() === id);
            bot.reload();
            expect(at()).toBe(id);
            part(id);
        }
        expect(Object.keys(parts)).toEqual(STAGES);
        expect(at()).toBe('done');
    });

    const wrong = Object.values(rounds).flatMap((round: Round) =>
        Object.keys(round.wrong).map((id) => [round.id, id] as const),
    );
    it.each(wrong)('says why %s is not %s, and leans one step', (id, decoy) => {
        const { bot, pull } = play({ at: id });
        bot.until(() => !bot.run.busy);
        if (id === 'orange') bot.use('rope');
        pull(decoy as Ware);
        expect(bot.run.tilt).toBe(1);
        expect(bot.run.tale.verdict).toMatchObject({
            right: false,
            done: true,
        });
        expect(bot.run.gone(decoy as Ware)).toBe(false);
        pull(RIGHT[id as RoundId]);
        expect(bot.run.gone(RIGHT[id as RoundId])).toBe(true);
    });

    it('takes any green box, and any book but one', () => {
        for (const [id, each] of [
            ['green', 'green1'],
            ['green', 'green3'],
            ['book', 'book1'],
        ] as const) {
            const { bot, pull } = play({ at: id });
            pull(each);
            expect(bot.run.gone(each)).toBe(true);
            expect(bot.run.tilt).toBe(0);
        }
    });

    it('falls into the pillows after three wrong things, and goes on', () => {
        const { bot, at, part, pull } = play({
            at: 'drum',
            took: { green: 'green2' },
        });
        for (let i = 0; i < MOST; i++) pull('drumRight');
        bot.until(() => bot.count('falls') === 1);
        bot.until(() => bot.run.falling === undefined && !bot.run.busy);
        expect(bot.run.tilt).toBe(0);
        expect(at()).toBe('drum');
        // What was right stays out.
        expect(bot.run.gone('green2')).toBe(true);
        expect(bot.run.walk.you.y).toBeGreaterThan(1);
        part('drum');
    });

    it('shakes when you pull too long at once', () => {
        const { bot, pull } = play({ at: 'green' });
        bot.until(() => !!bot.run.round && !bot.run.busy);
        bot.walk({ x: WARES.green1.x, z: WARES.green1.z + 0.75 }, 0.2);
        bot.wait(4, { hold: true });
        expect(bot.count('jerk')).toBe(1);
        expect(bot.run.gone('green1')).toBe(false);
        bot.wait(0.5);
        pull('green1');
    });

    it('hides what Mrs. Nga means until the thing is out', () => {
        const { bot, pull } = play({ at: 'green' });
        bot.until(() => !!bot.run.round);
        expect(bot.run.hidesMeaning(rounds.green.call)).toBe(true);
        pull('green1');
        expect(bot.run.hidesMeaning(rounds.green.call)).toBe(false);
    });
});
