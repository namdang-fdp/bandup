import { describe, expect, it } from 'vitest';
import {
    ROOFS,
    spots,
    TERRACE,
} from '@/features/journey/worlds/bu-hill/play-boss/data/map';
import {
    asks,
    book,
    drills,
    frees,
    roofs,
    said,
    surpriseOf,
    surprises,
    tricks,
    written,
    type SpotId,
} from '@/features/journey/worlds/bu-hill/play-boss/data/talk';
import {
    createRun,
    type Event,
} from '@/features/journey/worlds/bu-hill/play-boss/engine/run';
import {
    createSeeds,
    levelOf,
} from '@/features/journey/worlds/bu-hill/play-boss/engine/seeds';
import {
    fresh,
    LIDS,
    WAIT,
    type Saved,
    type Stage,
} from '@/features/journey/worlds/bu-hill/play-boss/logic/game';
import { player } from './bu-hill-tools';

const play = (more: Partial<Saved> = {}) =>
    player<Event, ReturnType<typeof createRun>>((emit) =>
        createRun({ ...fresh(() => 0), began: true, ...more }, emit, () => 0.3),
    );
type Player = ReturnType<typeof play>;

/** Waits, out of the shadows, until something can be said. */
function ready(p: Player) {
    for (let i = 0; i < 3000 && !p.run.pick && !p.run.asker.now; i++) {
        if (p.run.phase === 'rules') p.run.begin();
        const { you } = p.run.walk;
        const { list } = p.run.seeds;
        // Runs to where no shadow is
        if (
            list.some(
                (seed) => Math.hypot(seed.x - you.x, seed.z - you.z) < 1.3,
            )
        ) {
            const free = [-7, -3.5, 0, 3.5, 7]
                .flatMap((x) => [-4.5, 0, 3.5].map((z) => ({ x, z })))
                .find((at) =>
                    list.every(
                        (seed) =>
                            Math.hypot(seed.x - at.x, seed.z - at.z) > 1.3,
                    ),
                );
            if (free) p.run.walk.put(free, 0);
        }
        p.wait(1 / 30);
    }
}
const rightOf = (p: Player) =>
    p.run.game.stage === 'r1'
        ? surpriseOf(p.run.scene!).answer
        : tricks[p.run.game.turn].questions.find(
              ({ page }) => page === undefined,
          )!.id;
const until = (p: Player, stage: Stage) => {
    for (let i = 0; i < 200 && p.run.game.stage !== stage; i++) p.wait(0.5);
    expect(p.run.game.stage).toBe(stage);
};
function round(p: Player, after: Stage) {
    const from = p.run.game.stage;
    for (let i = 0; i < 9 && p.run.game.stage === from; i++) {
        ready(p);
        if (p.run.game.stage === from) p.run.choose(rightOf(p));
        p.wait(8);
    }
    until(p, after);
}
function calm(p: Player) {
    for (let i = 0; i < 300 && !p.run.mark; i++) p.wait(0.1);
}
function look(p: Player, id: SpotId) {
    p.reach('spot', id, spots[id]);
    p.use();
}
/** The three exercises on the step. */
function practise(p: Player, which: 'r1' | 'r2') {
    for (const own of drills[which]) {
        ready(p);
        expect(p.run.phase).toBe('drill');
        if (own.kind === 'choose') p.run.choose(own.answer);
        else p.run.answer(asks[1].answer);
        p.wait(4);
    }
}

describe('the boss', () => {
    it('is played from the first word to the ticket', () => {
        const p = play({ began: false });
        expect(p.run.isNew).toBe(true);
        ready(p);
        expect(p.said()[0]).toBe(said.welcome);
        expect(p.said()[1]).toBe(said.know);
        round(p, 'r2');
        expect(p.run.game.lids).toBe(LIDS);
        round(p, 'roof1');
        for (const roof of roofs) {
            expect(p.run.game.stage).toBe(roof.id);
            calm(p);
            expect(p.last()).toBe(roof.call.en);
            look(p, roof.right);
        }
        until(p, 'teach');
        ready(p);
        p.run.answer(asks[0].answer);
        until(p, 'try');
        ready(p);
        p.run.choose('thinking');
        until(p, 'end');
        expect(p.run.done).toBe(false);
        until(p, 'done');
        expect(p.run.done).toBe(true);
        const told = p.said().map(({ en }) => en);
        for (const line of [
            said.sorry,
            said.too,
            said.study,
            said.dinner,
            said.photos,
            said.ticket,
            said.clock,
            said.train,
        ])
            expect(told).toContain(line.en);
        expect(p.run.shows).toBe('clock');
    });
    it('has a reason in Vietnamese for every answer', () => {
        for (const { because } of [
            ...surprises.flatMap(({ replies }) => replies),
            ...tricks.flatMap(({ questions }) => questions),
        ])
            expect(because.vi.length).toBeGreaterThan(20);
        for (const { spots: three, right } of roofs) {
            expect(three).toHaveLength(3);
            for (const { id, wrong } of three)
                expect(!!wrong).toBe(id !== right);
        }
    });
});

describe('round 1', () => {
    it.each(surprises)(
        '$id: one right answer, and every wrong one costs a lid',
        ({ id, replies, answer }) => {
            for (const { id: said } of replies) {
                const queue = [
                    id,
                    ...surprises
                        .map((each) => each.id)
                        .filter((each) => each !== id),
                ];
                const p = play({ queue });
                ready(p);
                expect(p.run.scene).toBe(id);
                p.run.choose(said);
                expect(p.run.notes.now).toMatchObject({
                    kind: said === answer ? 'right' : 'wrong',
                });
                p.wait(1);
                expect(p.run.game.lids).toBe(said === answer ? LIDS : LIDS - 1);
                expect(p.run.game.queue).toHaveLength(said === answer ? 3 : 4);
            }
        },
    );
    it('shows what is asked about, and only then', () => {
        const p = play({ queue: ['dance', 'pot', 'cat', 'lamp'] });
        ready(p);
        expect(p.run.folks.minh?.act).toBe('dance');
        expect(p.run.folks.sau?.act).not.toBe('hold');
    });
    it('hides the meaning of a question until it is answered', () => {
        const p = play({ queue: ['pot', 'dance', 'cat', 'lamp'] });
        ready(p);
        const { question } = surpriseOf('pot');
        expect(p.run.hidesMeaning(question)).toBe(true);
        p.run.choose('pot');
        expect(p.run.hidesMeaning(question)).toBe(false);
    });
    it('gives fifteen seconds, and asks again later', () => {
        const p = play();
        ready(p);
        const first = p.run.scene!;
        p.wait(WAIT - 1);
        expect(p.run.game.lids).toBe(LIDS);
        p.wait(2);
        expect(p.run.game.lids).toBe(LIDS - 1);
        expect(p.run.game.queue.at(-1)).toBe(first);
        ready(p);
        expect(p.run.scene).not.toBe(first);
    });
    it('has no clock for who turned it off', () => {
        const p = play();
        p.run.timed(false);
        ready(p);
        p.wait(40);
        expect(p.run.game.lids).toBe(LIDS);
    });
    it('rains after a right answer, and the player can walk then', () => {
        const p = play();
        ready(p);
        p.run.choose(rightOf(p));
        for (let i = 0; i < 300 && p.run.phase !== 'rain'; i++) p.wait(0.1);
        expect(p.run.busy).toBe(false);
        const { x } = p.run.walk.you;
        p.wait(1, { x: 1 });
        expect(p.run.walk.you.x).not.toBe(x);
    });
});

describe('seeds', () => {
    const rain = (nth: number, moves: boolean) => {
        let hits = 0;
        let seed = 7;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const you = { x: 0, z: 0 };
        const seeds = createSeeds(
            random,
            () => hits++,
            () => undefined,
        );
        seeds.start(levelOf(nth, 0));
        for (let t = 0; t < 12; t += 1 / 60) {
            seeds.step(you, 1 / 60);
            const over = seeds.list.filter(
                (each) =>
                    each.time < each.warn &&
                    Math.hypot(each.x - you.x, each.z - you.z) < each.r + 0.15,
            );
            if (!moves || !over.length) continue;
            // The best of eight ways, at the pace of somebody who walks
            const ways = Array.from({ length: 8 }, (_, i) => ({
                x: you.x + Math.sin((i * Math.PI) / 4),
                z: you.z + Math.cos((i * Math.PI) / 4),
            }))
                .filter(
                    ({ x, z }) =>
                        x > TERRACE.x0 &&
                        x < TERRACE.x1 &&
                        z > TERRACE.z0 &&
                        z < TERRACE.z1,
                )
                .map((to) => ({
                    to,
                    room: Math.min(
                        ...seeds.list.map((each) =>
                            Math.hypot(each.x - to.x, each.z - to.z),
                        ),
                    ),
                }))
                .sort((a, b) => b.room - a.room);
            const { to } = ways[0];
            you.x += (to.x - you.x) * (2.4 / 60);
            you.z += (to.z - you.z) * (2.4 / 60);
        }
        expect(seeds.falls).toBe(false);
        return hits;
    };
    it('hit who stands still', () => expect(rain(0, false)).toBeGreaterThan(0));
    it('miss who walks out of the shadow', () => {
        for (const nth of [0, 1, 2]) expect(rain(nth, true)).toBe(0);
    });
    it('fall more slowly after a loss', () => {
        expect(levelOf(1, 1).warn).toBeGreaterThan(levelOf(1, 0).warn);
        expect(levelOf(1, 1).every).toBeGreaterThan(levelOf(1, 0).every);
    });
});

describe('round 2', () => {
    it.each(tricks.map((own, turn) => ({ ...own, turn })))(
        '$id: only what the book cannot answer is right',
        ({ questions, turn, stumbles }) => {
            for (const { id, page } of questions) {
                const p = play({ stage: 'r2', turn });
                ready(p);
                p.run.choose(id);
                p.wait(page === undefined ? 5 : 9);
                expect(p.said()).toContain(
                    page === undefined ? stumbles : book[page],
                );
                expect(p.run.game.lids).toBe(
                    page === undefined ? LIDS : LIDS - 1,
                );
                expect(p.run.game.turn).toBe(
                    page === undefined ? turn + 1 : turn,
                );
            }
        },
    );
});

describe('a loss', () => {
    it.each(['r1', 'r2'] as const)(
        '%s: three exercises with Mrs. Sau, then the same round again',
        (stage) => {
            const p = play({ stage });
            for (let i = 0; i < 9 && p.run.phase !== 'lost'; i++) {
                ready(p);
                if (!p.run.pick) break;
                p.run.choose(
                    p.run.pick!.options.find(({ id }) => id !== rightOf(p))!.id,
                );
                for (
                    let n = 0;
                    n < 60 && !p.run.pick && (p.run.phase as string) !== 'lost';
                    n++
                )
                    p.wait(0.2);
            }
            ready(p);
            expect(p.said()).toContain(said.lost);
            expect(p.run.phase).toBe('drill');
            expect(p.run.sits).toBe(true);
            // A wrong one costs nothing and can be tried again
            const own = drills[stage][0];
            if (own.kind === 'choose') {
                p.run.choose(own.options.find((each) => each !== own.answer)!);
                expect(p.run.notes.now?.kind).toBe('wrong');
                expect(p.run.game.drill).toBe(0);
            }
            practise(p, stage);
            expect(p.run.phase).toBe('rules');
            expect(p.run.game).toMatchObject({
                stage,
                lids: LIDS,
                turn: 0,
                lost: 1,
            });
            expect(p.run.game.queue).toHaveLength(4);
            round(p, stage === 'r1' ? 'r2' : 'roof1');
        },
    );
    it('builds the question about the fish, wrong first', () => {
        const p = play({ stage: 'r2', drill: 1, lids: 0, lost: 1 });
        ready(p);
        expect(p.run.asker.now?.id).toBe('feed');
        expect(
            p.run.answer(['do', 'you', 'feed', 'your fish', 'how often']).right,
        ).toBe(false);
        expect(p.run.answer(asks[1].answer).right).toBe(true);
        p.wait(4);
        expect(p.run.game.drill).toBe(2);
    });
});

describe('round 3', () => {
    it.each(
        roofs.flatMap(({ id, spots: three, right }) =>
            three.map((spot) => ({
                stage: id,
                spot: spot.id,
                right: spot.id === right,
            })),
        ),
    )('$stage $spot: $right', ({ stage, spot, right }) => {
        const p = play({ stage });
        calm(p);
        look(p, spot);
        expect(p.run.notes.now?.kind).toBe(right ? 'right' : 'wrong');
        expect(p.run.game.stage === stage).toBe(!right);
        expect(p.run.game.lids).toBe(LIDS);
        if (right) return;
        expect(p.run.slips).toBeGreaterThan(0);
        // Kiki goes round once, and the call comes again
        p.wait(10);
        expect(p.run.walk.near?.kind).toBe('spot');
        expect(
            p
                .said()
                .filter(
                    ({ en }) =>
                        en === roofs.find(({ id }) => id === stage)!.call.en,
                ),
        ).toHaveLength(2);
    });
    it('is reached on foot, over planks that lie there only in time', () => {
        const p = play({ stage: 'roof1' });
        p.wait(9, { x: 1 });
        const { you } = p.run.walk;
        expect(you.x).toBeGreaterThan(ROOFS[0].x0);
        p.run.walk.put({ x: ROOFS[0].x1 - 0.8, z: 0 }, Math.PI / 2);
        p.wait(3, { x: 1 });
        expect(you.x).toBeLessThan(ROOFS[0].x1 + 0.2);
        p.run.game.stage = 'roof2';
        p.wait(4, { x: 1 });
        expect(you.x).toBeGreaterThan(ROOFS[1].x0);
    });
});

describe('round 4', () => {
    it.each([asks[0].answer, ...asks[0].also!])(
        'takes %j %j %j %j %j %j',
        (...pieces) => {
            const p = play({ stage: 'teach' });
            ready(p);
            expect(p.run.answer(pieces as unknown as string[]).right).toBe(
                true,
            );
            until(p, 'try');
        },
    );
    it('repeats a wrong sentence, and nothing is lost', () => {
        const p = play({ stage: 'teach' });
        ready(p);
        const answer = p.run.answer([
            'you',
            'could',
            'say',
            'that',
            'again',
            'please',
        ]);
        expect(answer.right).toBe(false);
        expect(
            p
                .said()
                .slice(-2)
                .map(({ en }) => en),
        ).toEqual([answer.said, said.strange.en]);
        expect(p.run.game.lids).toBe(LIDS);
        expect(p.run.asker.now?.id).toBe('again');
    });
    it('writes the comma', () => {
        expect(written('Could you say that again please?')).toBe(
            'Could you say that again, please?',
        );
        expect(written('Could you please say that again?')).toBe(
            'Could you please say that again?',
        );
    });
    it.each(frees)(
        '$id gets a real answer after Kiki asks back',
        ({ id, text, reply }) => {
            const p = play({ stage: 'try' });
            ready(p);
            p.run.choose(id);
            until(p, 'end');
            expect(
                p
                    .said()
                    .slice(0, 5)
                    .map(({ en }) => en),
            ).toEqual([
                text.en,
                said.again.en,
                text.en,
                reply.en,
                said.notYours.en,
            ]);
        },
    );
});

describe('a reload in the middle', () => {
    it.each(['r1', 'r2', 'teach', 'try', 'end'] as const)(
        'goes on in %s',
        (stage) => {
            const p = play({
                stage,
                turn: stage === 'r2' ? 1 : 0,
                lids: 2,
                queue: ['cat', 'lamp'],
            });
            if (stage === 'end') return until(p, 'done');
            ready(p);
            expect(p.run.pick ?? p.run.asker.now).toBeTruthy();
            expect(p.run.game.stage).toBe(stage);
        },
    );
    it('goes on with the practice', () => {
        const p = play({ stage: 'r1', drill: 2, lids: 0, lost: 1 });
        ready(p);
        expect(p.run.phase).toBe('drill');
        expect(p.run.pick?.question?.en).toBe("What's Minh doing?");
    });
    it('does not get the lids back', () => {
        const p = play({ stage: 'r1', lids: 1 });
        ready(p);
        expect(p.run.game.lids).toBe(1);
    });
});
