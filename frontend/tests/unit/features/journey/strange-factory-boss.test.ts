import { describe, expect, it } from 'vitest';
import {
    asks,
    order,
    pairs,
    practice,
    promise,
    said,
    sheets,
    swaps,
    type Lane,
    type Round,
} from '@/features/journey/worlds/strange-factory/play-boss/data';
import {
    createRun,
    isRight,
} from '@/features/journey/worlds/strange-factory/play-boss/run';
import {
    createLanes,
    WARN,
} from '@/features/journey/worlds/strange-factory/play-boss/lanes';
import {
    fresh,
    hurt,
    SHIELDS,
    unpack,
    type State,
} from '@/features/journey/worlds/strange-factory/play-boss/state';
import { MOUTH } from '@/features/journey/worlds/strange-factory/play-boss/map';
import { checkAsk, listener, player, STILL } from './strange-factory-kit';

const begin = (from: Partial<State> = {}) => {
    const heard = listener();
    const run = createRun({ ...fresh(), ...from }, heard.emit, () => 0.1);
    return { run, heard, play: player(run) };
};
type All = ReturnType<typeof begin>;

/** One press for each belt. */
function to({ run }: All, lane: Lane) {
    for (let i = 0; i < 4 && run.lanes.lane !== lane; i++) {
        run.step({ ...STILL, x: Math.sign(lane - run.lanes.lane) }, 1 / 30);
        run.step(STILL, 1 / 30);
    }
    expect(run.lanes.lane).toBe(lane);
}
/** Time goes by, and you jump over everything. */
function dodge({ run }: All, done: () => unknown, most = 40) {
    for (let time = 0; time < most; time += 1 / 30) {
        if (done()) return;
        const jump = run.lanes.boxes.some(
            ({ lane, z, warn }) =>
                warn <= 0 && lane === run.lanes.lane && z > 2.2 && z < 4.2,
        );
        run.step({ ...STILL, jump }, 1 / 30);
    }
    throw new Error(`never: ${done}`);
}
const laneOf = (same: boolean): Lane => (same ? 0 : 2);

describe('the texts of the boss', () => {
    it('are the same, different, same, different', () => {
        expect(pairs.map(({ same }) => same)).toEqual([
            true,
            false,
            true,
            false,
        ]);
        expect(swaps.map(({ boxes, answer }) => boxes[answer])).toEqual([
            'was planned and drawn',
            'is against the rules',
            'be taken off',
        ]);
        // Never always the same belt
        expect(new Set(swaps.map(({ answer }) => answer)).size).toBe(3);
    });
    it.each([...asks, promise].map((ask) => [ask.id, ask] as const))(
        'the sentence %s has one meaning, and a reason for everything',
        (_, ask) => checkAsk(ask),
    );
    it('have one label that keeps the order, and mark what is wrong in the others', () => {
        expect(sheets.filter(({ right }) => right)).toHaveLength(1);
        for (const { en, bad, right } of sheets) {
            expect(bad.length > 0).toBe(!right);
            for (const part of bad) expect(en).toContain(part);
        }
        expect(order.en).toContain(
            'They have already been paid for by the parents.',
        );
    });
    it('give three questions of the lessons for each round', () => {
        expect(
            Object.values(practice).map((list) => list.map(({ id }) => id)),
        ).toEqual([
            ['f4-1', 'f4-5b', 'f3-2'],
            ['f4-4a', 'f4-6', 'f1-6b'],
            ['f2-5', 'f3-5', 'f4-3'],
            ['f2-3', 'f2-6', 'f4-6'],
        ]);
    });
});

describe('the belts', () => {
    const make = () => {
        let hits = 0;
        const lanes = createLanes(
            { hit: () => hits++, hops: () => {}, comes: () => {} },
            () => 0.1,
        );
        return { lanes, hits: () => hits };
    };
    it('warn two seconds before a box, which hits only who stays on the ground', () => {
        for (const [air, x, expected] of [
            [0, 0, 1],
            [0.5, 0, 0],
            [0, 1, 0],
        ]) {
            const { lanes, hits } = make();
            lanes.send();
            expect(lanes.lit(1)).toBe(true);
            for (let time = 0; time < WARN - 0.05; time += 1 / 30) {
                lanes.step({ x: 0 }, 0, 1 / 30);
                expect(lanes.boxes[0].z).toBeLessThan(-6);
            }
            for (let time = 0; time < 4; time += 1 / 30)
                lanes.step({ x }, air, 1 / 30);
            expect(hits()).toBe(expected);
        }
    });
});

it('loses one shield at a time, and comes out of the box with three', () => {
    let state = fresh();
    state = hurt(hurt(state));
    expect(state.shields).toBe(1);
    expect(state.packed).toBeUndefined();
    state = hurt({ ...state, round: 3, n: 2 });
    expect(state).toMatchObject({ shields: 0, packed: 0, losses: 1, round: 3 });
    expect(unpack(state)).toMatchObject({
        shields: SHIELDS,
        packed: undefined,
        n: 0,
        round: 3,
    });
});

describe('the fight', () => {
    it('can be won from the first pair to the radio, without losing a shield', () => {
        const all = begin();
        const { run, heard, play } = all;
        play.read();
        for (const { same, why } of pairs) {
            to(all, laneOf(same));
            run.step({ ...STILL, use: true }, 1 / 30);
            expect(run.desk.verdict).toMatchObject({ right: true, why });
            play.read();
        }
        expect(run.round).toBe(2);
        for (const { answer, why } of swaps) {
            to(all, answer);
            play.until(() => run.desk.verdict?.waits);
            expect(run.desk.verdict).toMatchObject({ right: true, why });
            play.read();
        }
        expect(run.round).toBe(3);
        for (const ask of asks) {
            expect(run.desk.ask?.id).toBe(ask.id);
            expect(heard.said().at(-1)).toBe(ask.says.en);
            dodge(all, () => run.lanes.boxes.some(({ z }) => z > 7));
            run.desk.answer(ask.answer);
            play.read();
        }
        expect(run.round).toBe(4);
        expect(run.game.shields).toBe(SHIELDS);
        play.wait(60);
        expect(run.game.read).toBe(false);
        run.fly();
        const right = sheets.find((sheet) => sheet.right)!;
        const near = run.sheetAt(right.id);
        play.stand(near.x, near.z);
        expect(run.reading).toBe(right.id);
        play.use();
        expect(run.held).toBe(right.id);
        play.stand(MOUTH.x, MOUTH.z + 0.6);
        play.use();
        expect(run.desk.verdict).toMatchObject({ right: true, why: right.why });
        play.read();
        run.desk.answer([
            'your labels',
            'will read',
            'by two hundred children',
        ]);
        expect(run.game.shields).toBe(SHIELDS);
        expect(heard.said()).toContain('My labels will read children?');
        run.desk.answer(promise.answer);
        play.read();
        play.until(() => run.done);
        expect(heard.said().slice(-5)).toEqual(
            [said.thanks, said.thanked, said.left, said.same, said.radio].map(
                ({ en }) => en,
            ),
        );
        expect(heard.count('over')).toBe(1);
    });

    it('takes a shield for every wrong pair, and for none chosen in time', () => {
        for (const [i, { same }] of pairs.entries()) {
            const all = begin({ n: i });
            all.play.read();
            to(all, laneOf(!same));
            all.run.step({ ...STILL, use: true }, 1 / 30);
            expect(all.run.desk.verdict?.right).toBe(false);
            expect(all.run.game.shields).toBe(2);
        }
        const late = begin({ n: 1 });
        late.play.read();
        dodge(late, () => late.run.desk.verdict?.waits);
        expect(late.run.desk.verdict?.right).toBe(false);
        // The first pair has no clock, and nobody has one who does not want it.
        const first = begin();
        first.play.read();
        first.play.wait(40);
        expect(first.run.desk.verdict).toBeUndefined();
        const calm = begin({ n: 1 });
        calm.run.timed(false);
        calm.play.read();
        calm.play.wait(40);
        expect(calm.run.desk.verdict).toBeUndefined();
    });

    it('takes a shield for every wrong box of words', () => {
        for (const [i, { answer }] of swaps.entries())
            for (const lane of [0, 1, 2] as const) {
                const all = begin({ round: 2, n: i });
                all.play.read();
                to(all, lane);
                all.play.until(() => all.run.desk.verdict);
                expect(all.run.desk.verdict?.right).toBe(lane === answer);
                expect(all.run.game.shields).toBe(lane === answer ? 3 : 2);
            }
    });

    it('takes one shield when the time for a sentence is over, and only one', () => {
        const all = begin({ round: 3 });
        all.play.read();
        dodge(all, () => !all.run.desk.limit, 60);
        expect(all.run.game.shields).toBe(2);
        dodge(all, () => all.run.game.time > 70, 90);
        expect(all.run.game.shields).toBe(2);
        all.run.desk.answer(['the bottles', 'will be', 'collecting', 'at six']);
        expect(all.run.game.shields).toBe(1);
    });

    it('burns a wrong label, and lets the others fly on', () => {
        for (const sheet of sheets.filter(({ right }) => !right)) {
            const { run, play } = begin({ round: 4, read: true });
            const { x, z } = run.sheetAt(sheet.id);
            play.stand(x, z);
            play.use();
            play.stand(MOUTH.x, MOUTH.z + 0.6);
            play.use();
            expect(run.burns?.id).toBe(sheet.id);
            play.until(() => run.desk.verdict);
            expect(run.desk.verdict?.why).toBe(sheet.why);
            play.read();
            expect(run.game).toMatchObject({ shields: 2, burnt: [sheet.id] });
            play.stand(x, z);
            expect(run.reading).not.toBe(sheet.id);
        }
    });

    it.each([1, 2, 3, 4] as Round[])(
        'packs you in round %i, asks three questions, and begins that round again',
        (round) => {
            const all = begin({ round, n: round === 4 ? 0 : 1, shields: 1 });
            const { run, heard, play } = all;
            play.read();
            if (round === 4) {
                run.fly();
                const { x, z } = run.sheetAt('late');
                play.stand(x, z);
                play.use();
                play.stand(MOUTH.x, MOUTH.z + 0.6);
                play.use();
            } else if (round === 3) run.desk.answer(['must be']);
            else play.until(() => run.game.packed !== undefined, {}, 40);
            play.until(() => run.desk.verdict?.waits);
            play.read();
            expect(heard.said()).toContain(said.packed.en);
            for (const task of practice[round]) {
                expect(run.drillTask?.id).toBe(task.id);
                run.drill(['something else']);
                expect(run.desk.verdict?.right).toBe(false);
                const given =
                    task.type === 'choice'
                        ? [task.options[task.answer]]
                        : task.type === 'match'
                          ? [task.answers[0]]
                          : task.type === 'gap'
                            ? [task.accept[0]]
                            : task.type === 'tiles'
                              ? task.answer
                              : [];
                expect(isRight(task, given)).toBe(true);
                run.drill(given);
                // The last one opens the card of the round
                run.desk.next();
                play.wait(0.1);
            }
            expect(run.desk.brief).toBeDefined();
            expect(run.game).toMatchObject({
                round,
                n: 0,
                shields: SHIELDS,
                packed: undefined,
                losses: 1,
            });
        },
    );

    it('goes on where it was after a reload', () => {
        const third = begin({ round: 3, n: 2, shields: 2 });
        third.play.read();
        expect(third.run.desk.ask?.id).toBe('fire');
        const box = begin({ round: 2, shields: 0, packed: 1, losses: 1 });
        expect(box.run.drillTask?.id).toBe('f4-6');
        const last = begin({ round: 4, n: 1, read: true });
        expect(last.run.desk.ask?.id).toBe('promise');
        const end = begin({ round: 4, n: 1, read: true, stage: 'end' });
        end.play.until(() => end.run.done);
        expect(begin({ stage: 'done' }).run.done).toBe(true);
    });
});
