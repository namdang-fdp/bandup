import { describe, expect, it } from 'vitest';
import { judgeAsk } from '@/features/journey/worlds/strange-factory/kit/ask';
import {
    items,
    reports,
    said,
} from '@/features/journey/worlds/strange-factory/play-1/data';
import {
    DOORS,
    postOf,
} from '@/features/journey/worlds/strange-factory/play-1/map';
import { createRun } from '@/features/journey/worlds/strange-factory/play-1/run';
import {
    fresh,
    isChecked,
    JAM,
    pass,
    pull,
    secondsFor,
    type State,
} from '@/features/journey/worlds/strange-factory/play-1/state';
import { checkAsk, listener, player } from './strange-factory-kit';

const begin = (from: Partial<State> = {}) => {
    const heard = listener();
    const run = createRun({ ...fresh(), ...from }, heard.emit);
    return { run, heard, play: player(run) };
};
const wrong = items.filter(({ fine }) => !fine).map(({ id }) => id);

describe('the belt', () => {
    it('has five wrong things and three good ones, as in the script', () => {
        expect(wrong).toEqual([
            'bottleBlue',
            'sandals',
            'chair',
            'potOnLid',
            'umbrella',
        ]);
        expect([0, 2, 3, 5, 6, 9].map(secondsFor)).toEqual([
            14, 14, 11, 11, 9, 9,
        ]);
    });
    it('keeps a good thing, and brings a wrong one back after three others', () => {
        const start = fresh();
        expect(pull({ ...start, queue: ['fan', 'box'] }).queue).toHaveLength(2);
        const { state } = pass(start);
        expect(state.queue.indexOf('bottleBlue')).toBe(3);
        expect(state.pulled).toEqual([]);
    });
    it('stops and starts slowly again after three in a row', () => {
        let state: State = {
            ...fresh(),
            pace: 7,
            queue: ['bottleBlue', 'sandals', 'chair', 'potOnLid'],
        };
        const jams = Array.from({ length: JAM }, () => {
            const next = pass(state);
            state = next.state;
            return next.jam;
        });
        expect(jams).toEqual([false, false, true]);
        expect(state).toMatchObject({ pace: 0, slips: 0 });
        expect(state.queue).toHaveLength(4);
    });
    it('is done only with all five pulled', () => {
        expect(isChecked({ ...fresh(), queue: [] })).toBe(false);
        expect(isChecked({ ...fresh(), queue: [], pulled: wrong })).toBe(true);
    });
});

describe('the reports', () => {
    it.each(reports.map((ask) => [ask.id, ask] as const))(
        'of %s: one meaning, and a reason for everything',
        (_, ask) => checkAsk(ask),
    );
    it('have the answers of Ms. Thoa to the trap pieces', () => {
        const heard = reports.map(
            (ask) => judgeAsk(ask, [ask.slips[0].when as string]).line?.en,
        );
        expect(heard).toEqual([
            "The lids painted something? Lids can't paint!",
            "What did they forget? They're shoes!",
            'The pot put what on top of the lid?',
            "Changed who? The paper can't change anybody.",
        ]);
        expect(
            judgeAsk(reports[3], [
                'on Monday',
                'the instructions',
                'were changed',
            ]).right,
        ).toBe(true);
    });
});

describe('the chapter', () => {
    it('opens only the small door, and says why not the others', () => {
        const { run, heard, play } = begin();
        play.read();
        for (const id of ['blue', 'big'] as const) {
            play.stand(DOORS[id].x, 3.7);
            play.use();
            expect(run.desk.verdict).toMatchObject({ right: false });
            expect(run.game.step).toBe('gate');
            play.wait(1.5);
        }
        expect(heard.said()).toEqual([
            'Are you a box? Read the sign!',
            'Are you the director? Read the sign!',
        ]);
        // The box has pushed you back
        play.stand(DOORS.blue.x, 3.7);
        play.use();
        play.wait(1);
        expect(run.you.z).toBeGreaterThan(5);
        play.stand(DOORS.small.x, 3.7);
        play.use();
        expect(run.desk.verdict).toMatchObject({ right: true, waits: true });
        play.read();
        expect(run.game.step).toBe('cuc');
    });

    it('can be played from the small door to the end, with real steps', () => {
        const { run, heard, play } = begin();
        play.read();
        play.walk(DOORS.small.x, 3.7);
        play.use();
        play.read();
        play.walk(DOORS.small.x, 1);
        play.walk(6, -1.5);
        play.use();
        play.walk(9.2, -1.9);
        play.use();
        play.until(() => run.desk.brief);
        play.read();
        play.walk(14, -2.6);
        play.walk(18, -2.6);
        play.walk(18, -1);
        play.walk(24, -1);
        play.until(() => {
            const { on } = run;
            if (on && wrong.includes(on.id)) {
                play.stand(on.x + 0.2, -1.1);
                play.use();
            }
            return run.game.step === 'report';
        });
        expect(run.game.passed).toEqual(['fan', 'box', 'lamp']);
        play.read();
        reports.forEach((ask, i) => {
            play.walk(postOf(i).x, -1.05);
            expect(run.works(i)).toBe(true);
            play.use();
            expect(run.desk.ask?.id).toBe(ask.id);
            run.desk.answer([...ask.answer].reverse());
            expect(run.desk.verdict?.right).toBe(false);
            run.desk.answer(ask.answer);
            play.read();
            expect(run.works(i)).toBe(false);
        });
        play.use();
        play.until(() => run.done);
        expect(heard.count('over')).toBe(1);
        expect(heard.count('built')).toBe(4);
        for (const line of Object.values(said))
            if (line !== said.fine) expect(heard.said()).toContain(line.en);
    });

    it('waits with the first thing, lets others go by, and tells why', () => {
        const { run, heard, play } = begin({ step: 'belt' });
        play.read();
        play.wait(30);
        expect(run.on).toMatchObject({ id: 'bottleBlue', x: 30 });
        play.stand(30, -1.1);
        play.use();
        play.until(() => run.on?.id === 'fan');
        play.stand(run.on!.x, -1.1);
        play.use();
        expect(heard.said().at(-1)).toBe(said.fine.en);
        // It goes on by itself, and you cannot pull it twice.
        play.stand(run.on!.x, -1.1);
        expect(run.walk.near).toBeUndefined();
        play.until(() => run.game.passed.includes('fan'));
        play.until(() => run.on?.id === 'sandals');
        play.until(() => !run.on);
        expect(run.game.queue.indexOf('sandals')).toBe(3);
        expect(run.desk.verdict?.right).toBe(false);
    });

    it('has no hurry when you do not want the clock', () => {
        const { run, play } = begin({
            step: 'belt',
            queue: ['fan', 'umbrella'],
            pulled: ['bottleBlue', 'sandals', 'chair', 'potOnLid'],
        });
        run.timed(false);
        play.wait(40);
        expect(run.on).toMatchObject({ id: 'fan', x: 30 });
        play.stand(32.4, -0.9);
        expect(run.walk.near?.kind).toBe('button');
        play.use();
        play.until(() => run.on?.id === 'umbrella');
    });

    it('goes on where it was after a reload', () => {
        const belt = begin({
            step: 'belt',
            queue: ['umbrella'],
            pulled: ['bottleBlue', 'sandals', 'chair', 'potOnLid'],
            passed: ['fan', 'box', 'lamp'],
        });
        expect(belt.run.desk.brief).toBeUndefined();
        belt.play.until(() => belt.run.on?.id === 'umbrella');
        const late = begin({ step: 'report', reports: 2 });
        late.play.stand(postOf(2).x, -1.05);
        late.play.use();
        expect(late.run.desk.ask?.id).toBe('pot');
        expect(begin({ step: 'done' }).run.done).toBe(true);
    });
});
