import { describe, expect, it } from 'vitest';
import {
    createChase,
    TIME,
} from '@/features/journey/worlds/strange-factory/play-4/chase';
import {
    calls,
    forks,
    said,
    talks,
    type Lane,
} from '@/features/journey/worlds/strange-factory/play-4/data';
import {
    GAPS,
    LAST_Z,
    shelvesZ,
} from '@/features/journey/worlds/strange-factory/play-4/map';
import { createRun } from '@/features/journey/worlds/strange-factory/play-4/run';
import {
    fresh,
    type State,
} from '@/features/journey/worlds/strange-factory/play-4/state';
import { checkAsk, listener, player, STILL } from './strange-factory-kit';

const begin = (from: Partial<State> = {}) => {
    const heard = listener();
    const run = createRun({ ...fresh(), ...from }, heard.emit, () => 0.5);
    return { run, heard, play: player(run) };
};
type All = ReturnType<typeof begin>;

it.each(talks.map((ask) => [ask.id, ask] as const))(
    'what it says about "%s" can be said in one way, and every other has its reason',
    (_, ask) => checkAsk(ask),
);

describe('the trail', () => {
    it('goes right, left, right, as in the script', () => {
        expect(forks.map(({ way }) => way)).toEqual(['right', 'left', 'right']);
    });
    it('is walked with real steps: a wrong way ends, and tells why', () => {
        const { run, play } = begin();
        play.read();
        forks.forEach((fork, i) => {
            const z = shelvesZ(i);
            const wrong = fork.way === 'left' ? 'right' : 'left';
            play.walk(GAPS[wrong], z + 1.6);
            play.walk(GAPS[wrong], z - 1.6);
            expect(run.lost).toBe(i);
            expect(run.desk.verdict).toMatchObject({
                right: false,
                why: fork.other,
            });
            // It goes nowhere
            expect(() => play.walk(GAPS[wrong], z - 6, 4)).toThrow();
            expect(run.game.forks).toBe(i);
            play.walk(GAPS[wrong], z + 1.6);
            play.walk(GAPS[fork.way], z + 1.6);
            play.walk(GAPS[fork.way], z - 1.6);
            expect(run.desk.verdict).toMatchObject({
                right: true,
                why: fork.why,
            });
            expect(run.game.forks).toBe(i + 1);
            play.walk(GAPS[fork.way], z - 5.2);
        });
        play.walk(9, LAST_Z + 0.4);
        play.until(() => run.game.step === 'chase', { z: -1 });
    });
});

/** Goes to a lane with single presses, and jumps over what comes. */
function chase({ run, play }: All, want: (call: number) => Lane, most = 120) {
    for (let time = 0; time < most; time += 1 / 15) {
        const { chase: hunt, game } = run;
        if (game.step !== 'chase') return;
        if (run.desk.reads) play.read();
        const to = hunt.phase === 'call' ? want(hunt.call) : hunt.lane;
        const box = hunt.crates.some(
            ({ lane, away }) => lane === hunt.lane && away > 0.4 && away < 2.2,
        );
        run.step({ ...STILL, x: Math.sign(to - hunt.lane), jump: box }, 1 / 30);
        run.step(STILL, 1 / 30);
    }
}

describe('the chase', () => {
    it('takes every lane that is safe, and no other', () => {
        calls.forEach((call, i) => {
            for (const lane of [0, 1, 2, 3, 4] as const) {
                const passes: boolean[] = [];
                const hunt = createChase(
                    i,
                    {
                        calls: () => {},
                        passes: (_, right) => passes.push(right),
                        hits: () => {},
                        coughs: () => {},
                        hops: () => {},
                        over: () => {},
                    },
                    () => 0.5,
                );
                for (
                    let time = 0;
                    time < 20 && !passes.length;
                    time += 1 / 15
                ) {
                    hunt.step(
                        { ...STILL, x: Math.sign(lane - hunt.lane) },
                        1,
                        1 / 30,
                    );
                    hunt.step(STILL, 1, 1 / 30);
                }
                expect(passes, `${i} in ${lane}`).toEqual([
                    call.safe.includes(lane),
                ]);
            }
        });
        // Enough time to read, most of all at first
        expect(TIME[0]).toBeGreaterThan(TIME[1]);
    });
    it('can be won, and calls with every voice', () => {
        const all = begin({ step: 'chase', forks: 3 });
        chase(all, (call) => calls[call].safe[0]);
        expect(all.run.game).toMatchObject({ step: 'talk', calls: 4 });
        expect(all.heard.said()).toEqual(
            expect.arrayContaining(calls.map(({ line }) => line.en)),
        );
        expect(all.run.game.missed).toEqual({});
    });
    it('calls again after a wrong turn, and never ends the game', () => {
        const all = begin({ step: 'chase', forks: 3, calls: 2 });
        let wrongs = 0;
        chase(all, () => ((all.run.game.missed['call-2'] ?? 0) < 2 ? 3 : 1));
        wrongs = all.run.game.missed['call-2'];
        expect(wrongs).toBe(2);
        expect(all.run.game.step).toBe('talk');
        const line = calls[2].line.en;
        expect(all.heard.said().filter((en) => en === line)).toHaveLength(3);
    });
});

describe('the corner', () => {
    it('lets it come nearer with every sentence, until it gives the order back', () => {
        const { run, heard, play } = begin({
            step: 'talk',
            forks: 3,
            calls: 4,
        });
        play.read();
        talks.forEach((ask) => {
            const before = run.printer.z;
            play.walk(67, run.printer.z + 1.1);
            play.use();
            expect(run.desk.ask?.id).toBe(ask.id);
            expect(heard.said().at(-1)).toBe(ask.says.en);
            run.desk.answer([
                ...ask.answer.slice(0, -1),
                ask.slips[0].when as string,
            ]);
            expect(run.desk.verdict?.right).toBe(false);
            expect(run.mood).toBe('confused');
            run.desk.answer(ask.answer);
            play.read();
            play.wait(1.5);
            expect(run.printer.z).toBeGreaterThan(before + 1);
        });
        play.until(() => run.done);
        expect(heard.said().slice(-3)).toEqual([
            said.here.en,
            said.labels.en,
            said.come.en,
        ]);
        expect(heard.count('over')).toBe(1);
    });
    it('goes on where it was after a reload', () => {
        const second = begin({ forks: 1 });
        expect(second.run.desk.brief).toBeUndefined();
        expect(second.run.you.z).toBeLessThan(shelvesZ(0) - 3);
        const late = begin({ step: 'talk', forks: 3, calls: 4, talks: 2 });
        late.play.walk(67, late.run.printer.z + 1.1);
        late.play.use();
        expect(late.run.desk.ask?.id).toBe('thank');
        // The page was closed in the middle of the last words
        const last = begin({ step: 'talk', forks: 3, calls: 4, talks: 3 });
        last.play.until(() => last.run.done);
        expect(begin({ step: 'done' }).run.done).toBe(true);
    });
});
