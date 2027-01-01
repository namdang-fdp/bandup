import { describe, expect, it } from 'vitest';
import {
    excuse,
    faults,
    papers,
    said,
} from '@/features/journey/worlds/strange-factory/play-2/data';
import {
    blocked,
    createGuard,
} from '@/features/journey/worlds/strange-factory/play-2/guard';
import {
    COVER,
    HALVES,
    LEVER,
    POSTS,
    slotOf,
} from '@/features/journey/worlds/strange-factory/play-2/map';
import { createRun } from '@/features/journey/worlds/strange-factory/play-2/run';
import {
    faultOf,
    fresh,
    moved,
    RIGHT,
    sampleAt,
    START,
    type State,
} from '@/features/journey/worlds/strange-factory/play-2/state';
import type { StationId } from '@/features/journey/worlds/strange-factory/kit/stations';
import { checkAsk, listener, player, STILL } from './strange-factory-kit';

const begin = (from: Partial<State> = {}) => {
    const heard = listener();
    const run = createRun({ ...fresh(), ...from }, heard.emit, () => 0.5);
    return { run, heard, play: player(run) };
};
const whole: Partial<State> = { step: 'push', halves: ['east', 'west'] };

function* permute(list: readonly StationId[]): Generator<StationId[]> {
    if (!list.length) yield [];
    for (const each of list)
        for (const rest of permute(list.filter((one) => one !== each)))
            yield [each, ...rest];
}

describe('the order of the machines', () => {
    it('is right in one way only, of all 720', () => {
        const right = [...permute(START)].filter((order) => !faultOf(order));
        expect(right).toEqual([[...RIGHT]]);
    });
    it('shows the first thing that the plan forbids, with its sentence', () => {
        expect(faultOf(START)?.id).toBe('lump');
        const order = (...ids: StationId[]) => faultOf(ids)?.id;
        expect(order('shape', 'paint', 'cool', 'test', 'lid', 'wrap')).toBe(
            'bubbles',
        );
        expect(order('shape', 'cool', 'test', 'paint', 'lid', 'wrap')).toBe(
            'washed',
        );
        expect(order('shape', 'cool', 'paint', 'lid', 'test', 'wrap')).toBe(
            'splash',
        );
        expect(order('shape', 'cool', 'paint', 'test', 'wrap', 'lid')).toBe(
            'paper',
        );
        for (const why of Object.values(faults)) expect(why).toMatch(/^".*":/);
    });
    it('needs three pushes', () => {
        let order = moved(START, 'shape', 0);
        order = moved(order, 'cool', 1);
        expect(moved(order, 'test', 3)).toEqual([...RIGHT]);
        expect(moved(START, 'paint', 9).at(-1)).toBe('paint');
    });
    it('makes a bottle step by step', () => {
        expect([0, 1, 2, 3, 4, 5, 6].map((n) => sampleAt(RIGHT, n))).toEqual([
            'lump',
            'raw',
            'cooled',
            'painted',
            'painted',
            'lidded',
            'box',
        ]);
    });
});

describe('Bolt', () => {
    it('sees nothing behind a crate, and you next to it', () => {
        const [x0, x1, z0] = COVER[2];
        const behind = { x: (x0 + x1) / 2, z: z0 - 0.5 };
        expect(blocked(COVER[2], POSTS.stairs, behind)).toBe(true);
        expect(blocked(COVER[2], POSTS.stairs, { x: x1 + 1, z: z0 })).toBe(
            false,
        );
    });
    it('says where he goes before he goes there, to all three in every round', () => {
        const told: string[] = [];
        const been: string[] = [];
        const guard = createGuard(
            {
                mutters: (to) => told.push(to),
                arrives: (at) => been.push(at),
                warns: () => {},
            },
            Math.random,
        );
        guard.start();
        for (let i = 0; i < 30 * 160; i++) guard.step(1 / 30);
        expect(been.length).toBeGreaterThan(8);
        expect(been).toEqual(told.slice(0, been.length));
        for (let i = 0; i + 3 <= been.length; i += 3)
            expect(new Set(been.slice(i, i + 3)).size).toBe(3);
        been.forEach((each, i) => i && expect(each).not.toBe(been[i - 1]));
    });
});

it.each([excuse, ...papers].map((ask) => [ask.id, ask] as const))(
    'the sentence %s has one meaning, and a reason for everything',
    (_, ask) => checkAsk(ask),
);

describe('the chapter', () => {
    it('gives the plan when both halves are there', () => {
        const { run, play } = begin();
        play.read();
        play.stand(HALVES.east.x, HALVES.east.z);
        play.use();
        expect(run.game.halves).toEqual(['east']);
        play.stand(HALVES.west.x, HALVES.west.z);
        play.use();
        expect(run.desk.verdict?.waits).toBe(true);
        play.read();
        expect(run.game.step).toBe('push');
    });

    function push(
        { run, play }: ReturnType<typeof begin>,
        id: StationId,
        to: number,
    ) {
        play.stand(run.spots[id], -2.75);
        const way = Math.sign(slotOf(to) - run.spots[id]);
        play.until(() => Math.abs(run.spots[id] - slotOf(to)) < 0.3, {
            hold: true,
            x: way,
        });
        play.wait(0.1);
        play.wait(1);
        expect(run.game.order[to]).toBe(id);
    }

    it('can be played from the first push to the last paper', () => {
        const all = begin({ ...whole, asked: true });
        const { run, heard, play } = all;
        // Nobody looks: that is tested below.
        run.guard.off('lights');
        play.stand(LEVER.x, LEVER.z + 0.7);
        play.use();
        play.until(() => run.desk.verdict);
        expect(run.desk.verdict).toMatchObject({ right: false, waits: true });
        play.read();
        push(all, 'shape', 0);
        push(all, 'cool', 1);
        push(all, 'test', 3);
        expect(run.game.order).toEqual([...RIGHT]);
        play.stand(LEVER.x, LEVER.z + 0.7);
        play.use();
        play.until(() => run.desk.verdict);
        expect(run.desk.verdict?.right).toBe(true);
        play.read();
        for (const paper of papers) {
            play.stand(run.spots[paper.at], -2.75);
            play.use();
            expect(run.desk.ask?.id).toBe(paper.id);
            const trap = paper.slips[0].when as string;
            run.desk.answer([paper.answer[0], trap]);
            expect(run.desk.verdict?.why).toBe(paper.slips[0].why);
            expect(run.mishap?.id).toBe(paper.id);
            run.desk.answer(paper.answer);
            play.read();
        }
        expect(heard.said()).toContain(said.noise.en);
        play.stand(LEVER.x, LEVER.z + 0.7);
        play.use();
        play.until(() => run.done);
        expect(heard.count('over')).toBe(1);
        for (const line of [said.happy, said.works, said.now, said.locked])
            expect(heard.said().filter((en) => en === line.en)).toHaveLength(1);
    });

    it('has a clock for the second paper only, and the clock costs nothing', () => {
        const { run, play } = begin({
            ...whole,
            step: 'papers',
            order: [...RIGHT],
        });
        play.stand(run.spots.shape, -2.75);
        play.use();
        expect(run.desk.limit).toBeUndefined();
        run.desk.answer(papers[0].answer);
        play.read();
        play.stand(run.spots.paint, -2.75);
        play.use();
        expect(run.desk.limit?.total).toBe(25);
        play.wait(26);
        expect(run.desk.limit).toBeUndefined();
        expect(run.desk.ask?.id).toBe('cool');
    });

    it('asks once why a machine has been moved, and puts it back', () => {
        const all = begin(whole);
        const { run, heard, play } = all;
        push(all, 'shape', 0);
        const before = [...run.game.order];
        // In front of his lamp, with a machine in your paws
        play.until(() => run.guard.phase === 'sweep');
        play.stand(run.spots.paint, -2.75);
        play.until(() => run.desk.ask, { hold: true, x: 1 }, 60);
        expect(heard.said()).toContain(said.why.en);
        expect(run.game.order).toEqual(before);
        expect(run.doubt).toBe(1);
        run.desk.answer(['it has been moved', 'by the order']);
        expect(heard.said().at(-1)).toContain('Orders have no hands');
        run.desk.answer(excuse.also![0]);
        play.read();
        expect(run.doubt).toBe(0);
        expect(run.game.asked).toBe(true);
    });

    it('carries you out after three times, and keeps the machines', () => {
        const { run, heard, play } = begin({
            ...whole,
            asked: true,
            order: [...RIGHT],
        });
        for (let time = 0; time < 200 && !run.game.outs; time += 1 / 30) {
            // Always right before him
            const { bolt } = run.guard;
            if (!run.busy)
                run.walk.put({
                    x: bolt.x + Math.sin(bolt.face) * 2,
                    z: bolt.z + Math.cos(bolt.face) * 2,
                });
            run.step(STILL, 1 / 30);
        }
        expect(run.game.outs).toBe(1);
        expect(heard.count('cut')).toBe(1);
        expect(heard.said()).toContain(said.out.en);
        expect(run.doubt).toBe(0);
        expect(run.game.order).toEqual([...RIGHT]);
        play.wait(0.5);
        expect(run.you.x).toBeGreaterThan(36);
    });

    it('goes on where it was after a reload', () => {
        expect(begin(whole).run.desk.brief).toBeUndefined();
        expect(begin(whole).run.guard.phase).toBe('work');
        const late = begin({
            ...whole,
            step: 'papers',
            papers: 2,
            order: [...RIGHT],
        });
        expect(late.run.guard.phase).toBe('off');
        late.play.stand(late.run.spots.test, -2.75);
        late.play.use();
        expect(late.run.desk.ask?.id).toBe('test');
        expect(begin({ ...whole, step: 'done' }).run.done).toBe(true);
    });
});
