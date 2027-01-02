// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    GATE_X,
    READS,
    SPOTS,
} from '@/features/journey/worlds/time-train/play-boss/data/map';
import {
    cards,
    DECK,
    drills,
    early,
    GATES,
    lanesOf,
    ORDER,
    PAPERS,
    questions,
    said,
    speak,
    thoughts,
    type SpotId,
} from '@/features/journey/worlds/time-train/play-boss/data/talk';
import {
    createRun,
    type Event,
} from '@/features/journey/worlds/time-train/play-boss/engine/run';
import {
    firstWrong,
    forward,
    fresh,
    laneOf,
    practised,
    rightCards,
    SECONDS,
    SLOW,
    store,
    turned,
    type Boss,
} from '@/features/journey/worlds/time-train/play-boss/logic/game';
import { playerOf } from './time-train-player';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

const play = (from?: Partial<Boss>) => {
    if (from) store.save({ ...fresh(), ...from });
    return playerOf((emit) =>
        createRun(store.load(), emit as (e: Event) => void, () => 0.5),
    );
};
type Player = ReturnType<typeof play>;
const reason = (p: Player) => p.run.asking.reason?.text;

/** Where you stand for it, and how to get there round the tables. */
const WAYS: Partial<Record<SpotId, { x: number; z: number }[]>> = {
    top2: [
        { x: 11, z: 0.6 },
        { x: 11.2, z: 1.6 },
    ],
    behind2: [
        { x: 13.4, z: 0.6 },
        { x: 13.2, z: 2.3 },
    ],
    behind1: [
        { x: 6.8, z: 0.6 },
        { x: 6.6, z: 2.3 },
    ],
    whole: [
        { x: 18.8, z: -1 },
        { x: 18.8, z: -3.6 },
    ],
    broken: [{ x: 21.8, z: -3.6 }],
    kitchen: [{ x: 26, z: -3.6 }],
};
const reach = (p: Player, id: SpotId) => {
    for (const at of WAYS[id] ?? [
        { x: SPOTS[id].x, z: id === 'red' ? -1 : SPOTS[id].z * 0.9 },
        { x: SPOTS[id].x, z: SPOTS[id].z * 0.9 },
    ])
        expect(p.straight(at)).toBe(true);
    expect(p.run.walk.near?.id).toBe(id);
};
const pick = (p: Player) => {
    expect(p.until(() => p.run.falls === 1)).toBe(true);
    const to = READS[p.run.game.step];
    if (p.run.you.z > 1.4) p.straight({ x: p.run.you.x, z: 1 });
    p.straight(to);
    p.press();
    expect(p.run.phase).toBe('read');
};
const paper = (p: Player) => {
    const { step } = p.run.game;
    pick(p);
    reach(p, PAPERS[step].right);
    if (step === 0) expect(p.until(() => p.run.whistled)).toBe(true);
    p.press();
    expect(p.run.phase).toBe('won');
    expect(p.run.asking.reason?.right).toBe(true);
    p.until(() => p.run.phase !== 'won');
};
const sort = (p: Player, ids: readonly (typeof ORDER)[number][]) => {
    for (const id of ids) p.run.place(id);
    return p.run.check();
};
/** Into the lane with this word. */
const through = (p: Player, word: string) => {
    const lane = lanesOf(p.run.game.step, p.run.lanes ? shift(p) : 0).indexOf(
        word,
    );
    const z = (lane - 1) * 2;
    p.walk(() => {
        const far = z - p.run.you.z;
        return Math.abs(far) < 0.2 ? undefined : { z: Math.sign(far) };
    });
    const { step, missed } = p.run.game;
    const before = missed[`gate${step}`];
    p.until(
        () =>
            p.run.game.step !== step ||
            p.run.game.stage !== 'three' ||
            p.run.game.missed[`gate${step}`] !== before,
        30,
        { x: -1, run: true },
    );
};
const shift = (p: Player) =>
    [0, 1, 2].find(
        (n) => lanesOf(p.run.game.step, n).join() === p.run.lanes!.join(),
    )!;
const solveDrill = (p: Player) => {
    const now = p.run.game.drill;
    expect(p.until(() => p.run.asking.on)).toBe(true);
    const { pick: choice, ask } = p.run.asking;
    if (choice) p.run.asking.say(choice.options.findIndex((o) => o.right));
    if (ask) expect(p.run.asking.answer(ask.answer)?.right).toBe(true);
    expect(p.until(() => p.run.game.drill !== now)).toBe(true);
};

describe('the rules', () => {
    it('takes a ticket for every turn, and then you practise', () => {
        let game = { ...fresh(), stage: 'four' as const, step: 2 } as Boss;
        game = turned(turned(game));
        expect(game).toMatchObject({ tickets: 1, step: 2 });
        game = turned(game);
        expect(game).toMatchObject({ tickets: 0, drill: 0, lost: 1 });
        game = practised(practised(practised(game)));
        expect(game).toMatchObject({ tickets: 3, step: 0, stage: 'four' });
        expect(game.drill).toBeUndefined();
    });
    it('gives three tickets for every round', () => {
        expect(
            forward({ ...fresh(), stage: 'one', step: 3, tickets: 1 }),
        ).toMatchObject({ stage: 'two', step: 0, tickets: 3 });
    });
    it('keeps the cards that lie right', () => {
        const slots = ['home', 'arrived', 'left', 'photo', 'hands'] as const;
        expect(rightCards(slots)).toEqual([true, false, false, true, true]);
        expect(firstWrong(slots)).toBe('arrived');
        expect(firstWrong(ORDER)).toBeUndefined();
        expect([...DECK].sort()).toEqual([...ORDER].sort());
    });
    it('puts the right word into another lane after a mistake', () => {
        GATES.forEach(({ answer, others }, gate) => {
            const lanes = [0, 1, 2].map((n) => lanesOf(gate, n));
            for (const lane of lanes)
                expect([...lane].sort()).toEqual([answer, ...others].sort());
            expect(new Set(lanes.map((l) => l.indexOf(answer))).size).toBe(3);
        });
        expect([-2, 0, 2].map(laneOf)).toEqual([0, 1, 2]);
    });
    it('has three exercises for every round you can lose', () => {
        for (const round of ['one', 'two', 'four'] as const)
            expect(drills(round)).toHaveLength(3);
    });
});

describe('round 1', () => {
    it('ends with the right place for every paper', () => {
        const p = play({ stage: 'one' });
        for (let i = 0; i < 4; i++) paper(p);
        expect(p.run.game).toMatchObject({ stage: 'two', missed: {} });
    });
    it.each(
        PAPERS.flatMap(({ spots, right }, step) =>
            (Object.keys(spots) as SpotId[])
                .filter((id) => id !== right)
                .map((id) => [step, id] as const),
        ),
    )('paper %i: tells why it is not "%s"', (step, id) => {
        const p = play({ stage: 'one', step });
        pick(p);
        reach(p, id);
        p.press();
        expect(reason(p)).toEqual(PAPERS[step].spots[id]);
        expect(p.run.game).toMatchObject({ tickets: 2, step });
        // The same paper again, with all its time
        expect(p.until(() => p.run.phase === 'read', 10)).toBe(true);
        expect(p.run.probe().left).toBeGreaterThan(SECONDS.paper - 1);
    });
    it('does not open the red door before the whistle', () => {
        const p = play({ stage: 'one' });
        pick(p);
        reach(p, 'red');
        expect(p.run.whistled).toBe(false);
        p.press();
        expect(reason(p)).toEqual(early);
        expect(p.run.game.tickets).toBe(2);
    });
    it('turns when the sand is up, three times as late without a limit', () => {
        const p = play({ stage: 'one' });
        pick(p);
        p.wait(SECONDS.paper - 1);
        expect(p.run.phase).toBe('read');
        p.wait(1.5);
        expect(reason(p)).toEqual(thoughts.late);
        const slow = play({ stage: 'one' });
        slow.run.timed(false);
        pick(slow);
        slow.wait(SECONDS.paper * SLOW - 1);
        expect(slow.run.phase).toBe('read');
    });
    it('costs three seconds to stand under the sand', () => {
        const p = play({ stage: 'one', step: 1 });
        p.until(() => reason(p) === thoughts.sand, 6);
        expect(reason(p)).toEqual(thoughts.sand);
        p.until(() => !p.run.columns.length, 20);
        pick(p);
        expect(p.run.probe().total).toBe(SECONDS.paper - 3);
        expect(p.run.game.tickets).toBe(3);
    });
});

describe('round 2', () => {
    it('catches the page, reads it, and puts the cards in order', () => {
        const p = play({ stage: 'two' });
        p.walk(() => {
            const { sheet, you, phase, walk } = p.run;
            if (phase !== 'catch') return;
            const [x, z] = [sheet.x - you.x, sheet.z - you.z];
            return {
                x: Math.abs(x) > 0.2 ? Math.sign(x) : 0,
                z: Math.abs(z) > 0.2 ? Math.sign(z) : 0,
                run: true,
                use: walk.near?.kind === 'page',
            };
        }, 60);
        expect(p.run.phase).toBe('study');
        p.run.next();
        expect(p.run.phase).toBe('order');
        expect(p.run.check()).toBeUndefined();
        expect(sort(p, ORDER)?.right).toBe(true);
        expect(p.until(() => p.run.game.stage === 'three')).toBe(true);
    });
    it('sends wrong cards back and says why', () => {
        const p = play({ stage: 'two' });
        // By itself the sand ends the reading, and no ticket is lost.
        p.run.walk.put(p.run.sheet);
        p.run.walk.look();
        p.press();
        p.until(() => p.run.phase === 'order', 70);
        expect(p.run.game.tickets).toBe(3);
        expect(
            sort(p, ['arrived', 'left', 'home', 'photo', 'hands'])?.right,
        ).toBe(false);
        expect(reason(p)).toEqual(cards.arrived.note);
        expect(p.run.slots).toEqual([
            undefined,
            'left',
            undefined,
            'photo',
            'hands',
        ]);
        expect(p.run.game.tickets).toBe(2);
        p.until(() => p.run.phase === 'order');
        p.run.place('arrived');
        expect(p.run.takeBack(0)).toBe(true);
        expect(sort(p, ['home', 'arrived'])?.right).toBe(true);
    });
});

describe('round 3', () => {
    it('goes on through the right lanes', () => {
        const p = play({ stage: 'three' });
        for (const { answer } of GATES) through(p, answer);
        expect(p.run.game).toMatchObject({ stage: 'four', missed: {} });
        expect(p.until(() => p.run.phase === 'letter')).toBe(true);
    });
    it.each(
        GATES.flatMap(({ others }, step) =>
            others.map((word) => [step, word] as const),
        ),
    )('gate %i: "%s" takes you back, and no ticket', (step, word) => {
        const p = play({ stage: 'three', step });
        const before = p.run.lanes;
        through(p, word);
        expect(reason(p)).toEqual(GATES[step].wrong);
        expect(p.run.game).toMatchObject({ step, tickets: 3 });
        expect(p.until(() => p.run.phase === 'run')).toBe(true);
        expect(p.run.you.x).toBeGreaterThan(GATE_X[step] + 5);
        expect(p.run.lanes).not.toEqual(before);
        through(p, GATES[step].answer);
        expect(p.run.game.step === step && step < 5).toBe(false);
    });
    it('carries you back, but never too far', () => {
        const p = play({ stage: 'three' });
        p.wait(20);
        expect(p.run.you.x).toBeLessThan(GATE_X[0] + 9);
        expect(p.run.phase).toBe('run');
    });
});

describe('round 4, and the minute nobody knows', () => {
    it('can be finished', () => {
        const p = play({ stage: 'four' });
        p.run.next();
        for (const { options } of questions) {
            expect(p.until(() => p.run.phase === 'ask')).toBe(true);
            p.run.asking.say(options.findIndex(({ right }) => right));
            expect(p.run.asking.reason?.right).toBe(true);
            p.until(() => p.run.phase !== 'won');
        }
        expect(p.run.phase).toBe('clock');
        for (const wrong of [0, 1]) {
            p.run.asking.say(wrong);
            expect(p.run.asking.reason?.right).toBe(false);
            expect(p.run.shows).toBe([0, 40][wrong]);
        }
        expect(p.said(said.seen.en)).toBe(true);
        expect(p.run.game.tickets).toBe(3);
        p.run.asking.say(2);
        expect(p.until(() => p.run.phase === 'speak')).toBe(true);
        expect(p.run.train.minutes).toBe(41);
        p.run.asking.say(0);
        expect(p.until(() => p.run.done, 120)).toBe(true);
        for (const line of [said.nice, said.louder, said.smile, said.tiny])
            expect(p.said(line.en)).toBe(true);
        expect(p.count('over')).toBe(1);
    });
    it('takes either of the two sentences', () => {
        expect(speak.options.every(({ right }) => right)).toBe(true);
    });
    it.each(
        questions.flatMap(({ options }, step) =>
            options.flatMap(({ right }, i) => (right ? [] : [[step, i]])),
        ),
    )('question %i: tells why it is not answer %i', (step, i) => {
        const p = play({ stage: 'four', step });
        if (!step) p.run.next();
        p.run.asking.say(i);
        expect(reason(p)).toEqual(questions[step].options[i].note);
        expect(p.run.game).toMatchObject({ tickets: 2, step });
        expect(p.until(() => p.run.phase === 'ask')).toBe(true);
        expect(p.run.asking.pick?.id).toBe(questions[step].id);
    });
    it('turns when you do not answer', () => {
        const p = play({ stage: 'four', step: 1 });
        p.wait(SECONDS.question + 0.5);
        expect(p.run.game.tickets).toBe(2);
        expect(reason(p)).toEqual(thoughts.late);
    });
});

describe('losing', () => {
    it.each(['one', 'two', 'four'] as const)(
        'round %s: three exercises with An, then that round again',
        (stage) => {
            const p = play({ stage, drill: 0, tickets: 0, step: 0, lost: 1 });
            for (let i = 0; i < 3; i++) solveDrill(p);
            expect(p.run.game).toMatchObject({ stage, step: 0, tickets: 3 });
            expect(p.run.drill).toBeUndefined();
            expect(['take', 'catch', 'letter']).toContain(p.run.phase);
        },
    );
    it('says good night after the last ticket', () => {
        const p = play({ stage: 'four', step: 1, tickets: 1 });
        p.run.asking.say(0);
        expect(p.said(said.night.en)).toBe(true);
        expect(p.until(() => p.run.phase === 'drill')).toBe(true);
        // Wrong here costs nothing, and has a reason too.
        const wrong = p.run.asking.pick!.options.findIndex((o) => !o.right);
        p.run.asking.say(wrong);
        expect(p.run.asking.reason?.right).toBe(false);
        expect(p.run.game.drill).toBe(0);
        p.reload();
        expect(p.run.phase).toBe('drill');
    });
});

describe('the page is loaded again', () => {
    it('starts with his words and his rules', () => {
        const p = play();
        expect(p.said(said.nobody.en)).toBe(true);
        expect(p.until(() => p.run.phase === 'rules')).toBe(true);
        p.run.next();
        expect(p.run.game.stage).toBe('one');
        expect(p.reload().phase).toBe('take');
    });
    it.each([
        [{ stage: 'one', step: 2 }, 'take'],
        [{ stage: 'two' }, 'catch'],
        [{ stage: 'three', step: 4 }, 'run'],
        [{ stage: 'four' }, 'letter'],
        [{ stage: 'four', step: 2 }, 'ask'],
        [{ stage: 'clock' }, 'clock'],
        [{ stage: 'speak' }, 'speak'],
        [{ stage: 'end' }, 'nice'],
        [{ stage: 'done' }, 'over'],
    ] as const)('%o: %s', (from, phase) => {
        const p = play(from);
        p.wait(0.5);
        expect(p.reload().phase).toBe(phase);
        expect(p.run.game).toMatchObject(from);
    });
});
