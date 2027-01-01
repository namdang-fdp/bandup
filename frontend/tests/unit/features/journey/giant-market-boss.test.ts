// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { check, saidOf } from '@/features/journey/worlds/giant-market/kit/task';
import { fresh } from '@/features/journey/worlds/giant-market/kit/tale';
import {
    createAttack,
    INK,
    WARNS,
} from '@/features/journey/worlds/giant-market/play-boss/attack';
import { along } from '@/features/journey/worlds/giant-market/play-boss/chase';
import {
    ARENA,
    AT,
    map,
} from '@/features/journey/worlds/giant-market/play-boss/map';
import {
    createRun,
    store,
} from '@/features/journey/worlds/giant-market/play-boss/run';
import {
    fits,
    gaps,
    letterOf,
    practice,
    practiceOf,
    requests,
    slipReason,
    slots,
    turns,
    WORDS,
    type Word,
} from '@/features/journey/worlds/giant-market/play-boss/talk';
import type { Saved } from '@/features/journey/worlds/giant-market/kit/tale';
import { explore, squeezes } from '../town/map-checks';
import { checkTask, createBot, DT, rows } from './giant-market-player';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

type Mine = { text: string; right: boolean };
function play(saved: Partial<Saved> = {}, timed = false) {
    store.save({ ...fresh(), ...saved });
    const bot = createBot(map, (emit) => {
        const run = createRun(store.load(), emit);
        run.timed(timed);
        return run;
    });
    const at = () => bot.run.tale.game.at;
    const sheet = (which: (one: Mine) => boolean) => {
        bot.until(() => !!bot.run.turn && !bot.run.busy);
        const mine = bot.run.sheets.find(
            (one) => one.since === undefined && which(one),
        )!;
        const now = () => bot.run.sheets.find(({ name }) => name === mine.name);
        for (let n = 0; now()?.since === undefined; n++) {
            if (n > 1200) throw new Error('Never on the sheet');
            const { you } = bot.run.walk;
            const to = now()?.at;
            if (!to) break;
            if (Math.hypot(to.x - you.x, to.z - you.z) > 0.5) bot.towards(to);
            else bot.step({ jump: true });
        }
    };
    const word = (which: string) => {
        bot.until(() => !!bot.run.gap && !bot.run.busy && !bot.run.thrown);
        const piece = bot.run.pieces.find((one) => one.word === which)!;
        bot.walk(piece, 0.3, () => bot.run.walk.near?.id === which);
        bot.step({ use: true });
        bot.step();
        expect(bot.run.carried?.word).toBe(which);
        bot.use('throw');
        bot.until(() => !bot.run.thrown, undefined, 3);
    };
    /** Runs over words until the question is there. */
    const chase = (order: readonly Word[]) => {
        bot.until(() => !!bot.run.chase);
        for (let time = 0; bot.run.chase; time += DT) {
            if (time > 240) throw new Error('The question never came');
            const { taken, words } = bot.run.chase;
            const mine = words.find(
                (one) =>
                    one.word === order[taken.length] && one.slips === undefined,
            );
            // Without the word it waits: the bird comes round and loses the next one.
            if (mine) bot.walk(mine, 0.5, () => bot.run.chase?.taken !== taken);
            bot.step();
        }
    };
    const parts: Record<string, () => void> = {
        first() {
            for (const { id } of turns) {
                bot.until(() => bot.run.turn?.id === id && !bot.run.busy);
                sheet(({ right }) => right);
            }
        },
        gaps() {
            for (const gap of gaps) {
                bot.until(() => bot.run.gap === gap);
                word(gap.right);
            }
        },
        chase: () => chase(requests[0][0]),
        letter() {
            for (const { id } of slots) bot.right(id);
        },
        answer() {
            bot.use('letter');
        },
        apple() {
            bot.use('apple');
        },
        market() {},
    };
    const part = (id: string) => {
        bot.until(() => at() === id);
        parts[id]();
        bot.until(() => at() !== id, undefined, 90);
    };
    return { bot, at, part, sheet, word, chase };
}
const STAGES = [
    'first',
    'gaps',
    'chase',
    'letter',
    'answer',
    'apple',
    'market',
];

describe('the yard of the boss', () => {
    it('has no gap to get stuck in, and a way out of everywhere', () => {
        const open = explore(map.place);
        expect(open.escape).toBeUndefined();
        expect(squeezes(map.place, open)).toEqual([]);
    });
    it('has no step on the way of the bird that Bu cannot take', () => {
        let before = map.place.groundAt(along(0).x, along(0).z);
        for (let far = 0; far < 120; far += 0.1) {
            const { x, z } = along(far);
            const now = map.place.groundAt(x, z);
            expect(Math.abs(now - before), `${x} ${z}`).toBeLessThan(0.1);
            before = now;
        }
    });
});

describe('what the boss asks', () => {
    it.each(
        Object.values(practice)
            .filter((task) => task.id !== 'P7')
            .map((task) => [task.id, task] as const),
    )('has a reason for every answer to %s', (_, task) => checkTask(task));

    it('takes the practice letter in one order only', () => {
        const task = practice.P7;
        for (const row of rows(task.pieces)) {
            const { right, reason } = check(task, row);
            expect(right).toBe(row.join() === task.answer.join());
            expect(reason.vi).toBeTruthy();
        }
        expect(saidOf(task, task.answer)).toBe(
            'Dear Sir or Madam, I bought a hat from your shop last week. But it is too small. Could you please send me a bigger one? Yours faithfully,',
        );
    });

    it('has two right answers in three places of the letter, and a reason for all', () => {
        expect(
            slots.map(
                ({ options }) => options.filter(({ right }) => right).length,
            ),
        ).toEqual([2, 2, 2, 1]);
        for (const task of slots)
            for (const { text, right, meaning } of task.options) {
                const verdict = check(task, [text]);
                expect(verdict.right).toBe(!!right);
                expect(verdict.reason.vi.length).toBeGreaterThan(10);
                if (right) expect(verdict.meaning).toBe(meaning);
                else expect(verdict.reason).not.toBe(task.reason);
            }
    });

    it('has a reason for every sheet and every word of the gaps', () => {
        for (const { right, wrong } of turns)
            for (const { reason } of [right, ...wrong])
                expect(reason.vi.length).toBeGreaterThan(10);
        for (const { text, wrong, reason } of gaps) {
            expect(text).toContain('___');
            expect(wrong).toHaveLength(2);
            expect([reason, ...wrong.map(([, why]) => why)]).toHaveLength(3);
        }
    });

    it('lets only words into the question that can still become one', () => {
        const ends: string[] = [];
        const grow = (so: readonly Word[]) => {
            const next = WORDS.filter((word) => !so.includes(word));
            const good = next.filter((word) => fits(so, word));
            for (const word of next.filter((each) => !good.includes(each)))
                expect(slipReason(so, word).vi.length).toBeGreaterThan(10);
            if (!good.length) ends.push(so.join(' '));
            else for (const word of good) grow([...so, word]);
        };
        grow([]);
        expect(ends.toSorted()).toEqual(
            requests.map(([order]) => order.join(' ')).toSorted(),
        );
    });

    it('practises what went wrong', () => {
        expect(practiceOf(1, {}).map(({ id }) => id)).toEqual([
            'P5',
            'P6',
            'P7',
        ]);
        expect(practiceOf(2, { B6: 1 }).map(({ id }) => id)).toContain('P42');
        expect(practiceOf(2, { B6: 1 })).toHaveLength(3);
    });
});

describe('planes and ink', () => {
    const you = { x: 14.5, z: 24, air: 0 };
    it('warns before a plane, hits once, and misses who jumps', () => {
        for (const air of [0, 0.7]) {
            const hit = vi.fn();
            const attack = createAttack(
                ARENA,
                { hit, splash: () => {} },
                () => 0.5,
            );
            attack.start('planes', 3, 0);
            attack.step(DT, you, false);
            expect(attack.planes).toHaveLength(3);
            for (let time = 0; time < WARNS - 0.1; time += DT)
                attack.step(DT, you, false);
            expect(hit).not.toHaveBeenCalled();
            for (let time = 0; time < 1.5; time += DT)
                attack.step(DT, { ...you, air }, false);
            expect(hit).toHaveBeenCalledTimes(air ? 0 : 1);
        }
    });
    it('is quiet where there are words', () => {
        const attack = createAttack(ARENA, { hit() {}, splash() {} });
        attack.start('ink', 4, 0);
        for (let n = 1; n <= 4; n++) {
            attack.prints();
            const [, edge] = attack.strips[n - 1];
            for (let time = 0; time < 12; time += DT) {
                attack.step(DT, { ...you, x: ARENA[0] + 0.5 }, false);
                for (const { x } of attack.blots)
                    expect(x).toBeGreaterThan(edge);
            }
        }
        expect(attack.blots).toEqual([]);
    });
    it('slows who stands in ink, and not for ever', () => {
        const attack = createAttack(
            ARENA,
            { hit() {}, splash() {} },
            () => 0.5,
        );
        attack.start('ink', 1, 0);
        attack.step(DT, you, false);
        for (let time = 0; time < INK.warns + INK.falls + 0.2; time += DT)
            attack.step(DT, you, true);
        expect(attack.wet).toBe(true);
        for (let time = 0; time < INK.lies + 0.5; time += DT)
            attack.step(DT, you, true);
        expect(attack.wet).toBe(false);
    });
});

describe('the boss', () => {
    it('can be won, and stays won with your letter', () => {
        const { bot, at, part } = play();
        for (const id of STAGES) part(id);
        expect(at()).toBe('done');
        expect(bot.count('over')).toBe(1);
        // On the way to a word Bu may run over another one. It costs nothing.
        const { missed } = bot.run.tale.game;
        expect(Object.keys(missed).filter((id) => id !== 'B8')).toEqual([]);
        bot.reload();
        expect(at()).toBe('done');
        expect(letterOf(bot.run.tale.game.said).map(({ en }) => en)).toEqual([
            'Dear Sir or Madam,',
            'I am writing to complain about a wand.',
            'We bought it from your factory last month.',
            'Yesterday it made an apple bigger than a train.',
            'There was too much flour in the bakery.',
            'Could you please repair the wand?',
            'Yours faithfully,',
        ]);
        bot.wait(1);
    });

    it('can be won with planes, ink and the clock', () => {
        const { bot, at, part } = play({}, true);
        for (const id of ['first', 'gaps', 'chase']) part(id);
        expect(at()).toBe('letter');
        expect(bot.count('over')).toBe(0);
    });

    it('goes on where you were after a reload, in every part', () => {
        const { bot, at, part } = play();
        for (const id of STAGES) {
            bot.until(() => at() === id);
            bot.wait(0.4);
            bot.reload();
            expect(at()).toBe(id);
            part(id);
        }
        expect(at()).toBe('done');
    });

    it('keeps what you have written of the letter', () => {
        const { bot, at } = play({ at: 'letter' });
        bot.until(() => bot.run.tale.task?.id === 'L1');
        expect(bot.run.folds).toBe(4);
        bot.say(['It made a girl as small as a button.']);
        bot.until(() => bot.run.tale.task?.id === 'L2');
        expect(bot.run.folds).toBe(3);
        bot.reload();
        bot.until(() => !!bot.run.tale.task);
        expect(at()).toBe('letter');
        expect(bot.run.tale.task?.id).toBe('L2');
        expect(bot.run.lines).toContain('It made a girl as small as a button.');
    });

    it.each(requests.map(([order, text]) => [text, order] as const))(
        'takes “%s”',
        (text, order) => {
            const { bot, at, chase } = play({ at: 'chase' });
            chase(order);
            bot.until(() => at() === 'letter');
            expect(bot.run.tale.game.said.B8).toBe(text);
        },
    );

    it('costs an eraser to be wrong, and three begin the round again', () => {
        const { bot, at, sheet } = play();
        sheet(({ right }) => right);
        bot.until(() => bot.run.turn?.id === 'B2');
        sheet(({ text }) => text === 'Your wand is stupid!');
        expect(bot.run.erasers).toBe(2);
        expect(bot.run.tale.verdict?.lines[0].en).toBe(
            "That's rude. Nobody answers a rude letter.",
        );
        sheet(({ right }) => !right);
        expect(bot.run.erasers).toBe(1);
        sheet(({ right }) => right);
        bot.until(() => bot.run.turn?.id === 'B3');
        sheet(({ right }) => !right);
        expect(bot.run.erasers).toBe(0);
        for (const id of ['P5', 'P6', 'P7']) bot.right(id);
        bot.until(() => bot.run.turn?.id === 'B1' && !bot.run.busy);
        expect(bot.run.erasers).toBe(3);
        expect(bot.run.lines).toEqual([]);
        expect(at()).toBe('first');
    });

    it('costs an eraser to throw the wrong word, or to be too slow', () => {
        const { bot, word } = play({ at: 'gaps' }, true);
        word('biggest');
        expect(bot.run.erasers).toBe(2);
        expect(bot.run.pieces.find((one) => one.word === 'biggest')?.gone).toBe(
            true,
        );
        bot.until(() => bot.run.erasers === 1);
        bot.until(() => bot.run.erasers === 0);
        for (let n = 0; n < 3; n++) {
            bot.until(() => !!bot.run.tale.task);
            bot.right(bot.run.tale.task!.id);
        }
        bot.until(() => bot.run.gap === gaps[0] && !bot.run.busy);
        expect(bot.run.erasers).toBe(3);
        expect(bot.run.lines).toHaveLength(3);
    });

    it('takes nothing from you in the chase', () => {
        const { bot } = play({ at: 'chase' });
        bot.until(() => !!bot.run.chase?.words.length);
        const before = bot.run.chase!.taken;
        bot.until(() =>
            bot.run.chase!.words.some(({ word }) => !fits([], word)),
        );
        const { x, z } = bot.run.chase!.words.find(
            ({ word }) => !fits([], word),
        )!;
        bot.run.walk.put({ x, z }, 0);
        bot.wait(0.7);
        expect(bot.run.chase!.taken).toEqual(before);
        expect(bot.run.tale.verdict?.right).toBe(false);
    });

    it('starts where Bu can stand', () => {
        for (const spot of [AT.start, AT.bench, AT.page])
            expect(map.place.groundAt(spot.x, spot.z)).toBe(0);
    });
});
