import { describe, expect, it } from 'vitest';
import { judgeAsk } from '@/features/journey/worlds/strange-factory/kit/ask';
import {
    guesses,
    jobs,
    ORDER,
    said,
    talks,
    type Name,
} from '@/features/journey/worlds/strange-factory/play-3/data';
import {
    JOBS,
    PAPER,
    THINGS,
    WHEEL,
} from '@/features/journey/worlds/strange-factory/play-3/map';
import { createRun } from '@/features/journey/worlds/strange-factory/play-3/run';
import {
    fresh,
    press,
    type State,
} from '@/features/journey/worlds/strange-factory/play-3/state';
import { checkAsk, listener, player } from './strange-factory-kit';

const begin = (from: Partial<State> = {}) => {
    const heard = listener();
    const run = createRun({ ...fresh(), ...from }, heard.emit);
    return { run, heard, play: player(run) };
};
const hall: Partial<State> = { step: 'hall', asked: [...ORDER] };

describe('what the robots hear', () => {
    it.each(jobs.map((ask) => [ask.id, ask] as const))(
        'about the %s: one way to say it, and a reason for everything',
        (_, ask) => checkAsk(ask),
    );
    it('tells a silly wish from a wrong order', () => {
        const [door] = jobs;
        const heard = (...pieces: string[]) => judgeAsk(door, pieces);
        expect(heard('I need to', 'have', 'the door', 'painted').line).toBe(
            undefined,
        );
        expect(heard('I need to', 'have', 'opened', 'the door').line?.en).toBe(
            'You have already done it? Great, then I can rest.',
        );
        expect(heard('I need to', 'opened', 'have', 'the door').line?.en).toBe(
            'Bip?',
        );
        expect(heard('the door', 'I need to').line?.en).toBe('The door...?');
    });
});

it('opens the valve at ten, and the hand goes back to five', () => {
    expect(press(3, 0.5)).toEqual({ pressure: 3.5, vents: false });
    expect(press(9.8, 0.5)).toEqual({ pressure: 5, vents: true });
});

describe('the chapter', () => {
    it('asks three people with what belongs to them, then finds who did it', () => {
        const { run, heard, play } = begin();
        play.read();
        for (const id of ORDER) {
            play.stand(THINGS[id].x, THINGS[id].z + 0.9);
            play.use();
            expect(run.holds).toBe(id);
            const who = run.people[talks[id].who];
            play.stand(who.x, who.z + 0.9);
            play.use();
            play.until(() => run.game.asked.includes(id));
            expect(heard.said()).toEqual(
                expect.arrayContaining([talks[id].ask.en, talks[id].tells.en]),
            );
        }
        expect(run.game.step).toBe('who');
        play.read();
        for (const name of ['vinh', 'cuc', 'thoa', 'bolt'] as Name[]) {
            const { x, z } = run.people[name];
            play.stand(x, z + 0.8);
            play.use();
            expect(heard.said().at(-1)).toBe(guesses[name].line.en);
            expect(run.desk.verdict).toMatchObject({
                right: name === 'bolt',
                why: guesses[name].why,
            });
        }
        play.read();
        play.until(() => run.desk.brief);
        expect(run.game.step).toBe('hall');
        expect(run.game.missed.who).toBe(3);
    });

    it('can be walked from the first door to the last sheet, with real steps', () => {
        const { run, heard, play } = begin(hall);
        run.timed(false);
        jobs.forEach((job, i) => {
            play.walk(JOBS[i].x, -0.9);
            play.use();
            expect(run.desk.ask?.id).toBe(job.id);
            const before = run.game.pressure;
            // Both silly wishes are done, and do not help.
            for (const { v3 } of job.wrong) {
                run.desk.answer([job.answer[0], 'have', job.answer[2], v3]);
                expect(run.doing).toMatchObject({ v3, right: false });
                play.until(() => !run.doing);
                expect(run.look(job.id)).toBe(v3);
                play.until(() => !run.busy || run.desk.ask);
            }
            expect(run.game.pressure).toBeCloseTo(before + 1);
            expect(run.game.jobs).toBe(i);
            run.desk.answer(job.answer);
            play.read();
            play.until(() => run.game.jobs === i + 1);
        });
        expect(heard.said()).toContain('Twelve metres!');
        play.walk(WHEEL.x - 0.6, -2.3);
        play.until(() => run.turned === 1, { hold: true });
        expect(run.game.pressure).toBe(0);
        play.until(() => run.game.step === 'room');
        play.walk(43, -0.5);
        play.walk(PAPER.x, -0.5);
        play.walk(PAPER.x, PAPER.z + 0.8);
        play.use();
        play.until(() => run.desk.verdict);
        play.read();
        play.until(() => run.done);
        expect(heard.count('over')).toBe(1);
        for (const line of [said.did, said.four, said.reading, said.order])
            expect(heard.said().filter((en) => en === line.en)).toHaveLength(1);
    });

    it('lets nobody over the oil, or past a door that is shut', () => {
        const { run, play } = begin({ ...hall, jobs: 2 });
        play.wait(4, { x: 1, run: true });
        expect(run.you.x).toBeLessThan(34);
        const first = begin(hall);
        first.play.read();
        first.play.wait(4, { x: 1, run: true });
        expect(first.run.you.x).toBeLessThan(24.3);
    });

    it('blows at ten, pushes you back one place, and keeps what is done', () => {
        const { run, heard, play } = begin({ ...hall, jobs: 2, pressure: 9.9 });
        play.stand(JOBS[2].x, -0.9);
        play.use();
        play.until(() => run.game.vents);
        expect(heard.count('vent')).toBe(1);
        expect(run.desk.ask).toBeUndefined();
        play.until(() => run.you.x < JOBS[1].x + 0.2);
        expect(run.game).toMatchObject({ jobs: 2, vents: 1 });
        expect(run.game.pressure).toBeLessThan(5.1);
        play.walk(JOBS[2].x, -0.9);
        play.use();
        expect(run.desk.ask?.id).toBe('floor');
    });

    it('moves the hand only for mistakes when you want no clock', () => {
        const { run, play } = begin({ ...hall, pressure: 2 });
        run.timed(false);
        play.wait(60);
        expect(run.game.pressure).toBe(2);
        const timed = begin({ ...hall, pressure: 2 });
        timed.play.wait(25);
        expect(timed.run.game.pressure).toBeCloseTo(3, 1);
    });

    it('goes on where it was after a reload', () => {
        for (const [i] of jobs.entries()) {
            const { run, play } = begin({ ...hall, jobs: i });
            play.walk(JOBS[i].x, -0.9);
            play.use();
            expect(run.desk.ask?.id).toBe(jobs[i].id);
        }
        const wheel = begin({ ...hall, step: 'wheel', jobs: 4, pressure: 6 });
        expect(wheel.run.turned).toBe(0);
        expect(begin({ ...hall, step: 'done', jobs: 4 }).run.done).toBe(true);
    });
});
