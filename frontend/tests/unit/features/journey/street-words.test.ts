// @vitest-environment jsdom
import { Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { film } from '@/features/journey/street/play-3/data/film';
import {
    letter,
    ORDER,
    originals,
    phrases,
    posters,
    questions,
    said,
    opens,
    points,
    whispers,
    type QuestionId,
} from '@/features/journey/street/play-3/data/mission';
import * as rules from '@/features/journey/street/play-3/logic/mission';
import { judge, sentence } from '@/features/journey/street/logic/sentence';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));
beforeEach(() => localStorage.clear());

/** Every way to put pieces in a row, so many at a time. */
function* rows(pieces: readonly string[], length: number): Generator<string[]> {
    if (!length) return yield [];
    for (const piece of pieces)
        for (const rest of rows(
            pieces.filter((each) => each !== piece),
            length - 1,
        ))
            yield [piece, ...rest];
}
/** Every sentence somebody takes, out of all that can be built. */
function taken(id: QuestionId) {
    const question = questions[id];
    const gap = question.start ?? question.rest;
    const most = gap ? 1 : question.pieces.length;
    const right = new Set<string>();
    for (let n = 1; n <= Math.min(most, 6); n++)
        for (const row of rows(question.pieces, n))
            if (judge(question, row).right) right.add(sentence(question, row));
    return [...right].toSorted();
}
const reply = (id: QuestionId, ...pieces: string[]) =>
    judge(questions[id], pieces).reply.en;

describe('reported speech: what counts', () => {
    it('round 1: it is over, so `had`; the past simple is what people say too', () => {
        expect(taken('left')).toEqual([
            "She said she didn't leave the gate open.",
            "She said she hadn't left the gate open.",
        ]);
        expect(reply('left', 'had left')).toBe('She did? I knew it!');
        // The present would be about every evening.
        expect(reply('left', "doesn't leave")).toContain('tonight');
    });

    it('round 2: `if` or `whether`, and no question inside', () => {
        expect(taken('music')).toEqual([
            'He asked if you had heard the music.',
            'He asked if you heard the music.',
            'He asked whether you had heard the music.',
            'He asked whether you heard the music.',
        ]);
        for (const row of [
            ['He asked', 'did you hear', 'the music'],
            ['He asked', 'if you', 'did you hear', 'the music'],
            ['if you', 'had heard', 'the music', 'He asked'],
            ['He asked', 'the music'],
        ])
            expect(reply('music', ...row)).toBe(
                'What music? Is he asking me to dance?',
            );
        // Who did not keep the words dry may remember the wrong thing.
        expect(
            reply('music', 'He asked', 'if you', 'had heard', 'the wind'),
        ).toContain("It's a storm");
    });

    it('round 3a: a request is `asked you not to`, nothing else', () => {
        expect(taken('secret')).toEqual(['She asked you not to tell anyone.']);
        for (const piece of ['to tell', "don't tell"])
            expect(reply('secret', 'She asked', 'you', piece, 'anyone')).toBe(
                'So I should tell everyone?',
            );
    });

    it('round 3b: still true, so the verb may go back or stay', () => {
        expect(taken('bed')).toEqual([
            'She asked me what time I go to bed.',
            'She asked me what time I went to bed.',
        ]);
        expect(
            reply('bed', 'She asked me', 'what time', 'do I go', 'to bed'),
        ).toBe("Do you go to bed now? It's only a quarter to nine!");
    });

    it.each([
        ['rumour', 'rumour'],
        ['claim', 'claim'],
        ['deny', 'denies'],
        ['doubt', 'doubt'],
    ] as const)('%s takes one word only', (id, word) => {
        const { start, rest, pieces } = questions[id];
        expect(taken(id)).toEqual([`${start} ${word} ${rest}`]);
        // Every wrong word is taken for something else.
        const wrong = pieces.filter((piece) => piece !== word);
        expect(new Set(wrong.map((piece) => reply(id, piece))).size).toBe(2);
    });
});

/** Tells everything right, up to this question. */
function until(id?: QuestionId) {
    let mission = { ...rules.fresh(), met: true };
    for (const each of ORDER) {
        if (each === 'rumour') mission = { ...mission, poster: true };
        if (each === id) break;
        mission = rules.ask(mission, each, questions[each].answer).mission;
    }
    return mission;
}

describe('the words you carry', () => {
    it('are two messages in the last round', () => {
        expect(rules.carriedBy(rules.fresh())).toBeUndefined();
        expect(rules.carriedBy(until('left'))).toMatchObject({
            round: 0,
            words: 6,
        });
        for (const id of ['secret', 'bed'] as const)
            expect(rules.carriedBy(until(id))).toMatchObject({
                round: 2,
                words: 12,
            });
        expect(rules.carriedBy(until('rumour'))).toBeUndefined();
    });

    it('are called over once more after two mistakes, but count as wet', () => {
        let mission = { ...until('left'), lost: 3.2 };
        const wrong = () => rules.ask(mission, 'left', ['had left']);
        mission = wrong().mission;
        expect(mission.again).toBe(false);
        const second = wrong();
        expect(second).toMatchObject({ right: false, help: true });
        mission = second.mission;
        expect(mission).toMatchObject({ again: true, missed: { left: 2 } });
        mission = rules.ask(mission, 'left', ["hadn't left"]).mission;
        expect(mission).toMatchObject({ again: false, lost: 0, kept: 2 });
    });

    it('are all kept by who stays dry', () => {
        expect(until('rumour').kept).toBe(rules.ALL_WORDS);
    });

    it('can only be told in their turn', () => {
        const mission = until('music');
        expect(rules.ask(mission, 'bed', questions.bed.answer).mission).toBe(
            mission,
        );
    });
});

describe('the rumour', () => {
    it('grows with every wrong word, and never further than the last window', () => {
        let mission = until('rumour');
        for (let i = 0; i < 9; i++)
            mission = rules.ask(mission, 'rumour', ['serious']).mission;
        expect(mission.spread).toBe(whispers.length);
        expect(rules.stageOf(mission)).toBe('trace');
        mission = rules.ask(mission, 'rumour', ['rumour']).mission;
        expect(rules.nextOf(mission)).toBe('claim');
    });
});

describe('the chase', () => {
    const begin = () => rules.startChase(until());
    /** Runs to the end. `tears` says which papers you take. */
    function chase(tears: (fact: boolean) => boolean) {
        let mission = begin();
        for (let part = 0; part < rules.STRETCHES; part++) {
            for (const { id, slot } of mission.posters.filter(
                ({ stretch }) => stretch === part,
            ))
                if (tears(posters[id].fact))
                    mission = rules.tear(mission, part, slot).mission;
            if (part < rules.STRETCHES - 1)
                mission = rules.pass(mission, part + 1).mission;
        }
        return rules.loseThem(mission);
    }

    it('starts after the last word', () => {
        expect(rules.startChase(until('doubt')).chase).toBe(false);
        expect(begin().posters).toHaveLength(6);
        expect(Object.values(posters).filter(({ fact }) => fact)).toHaveLength(
            3,
        );
    });

    it('asks for the rumours only', () => {
        const mission = chase((fact) => !fact);
        expect(mission).toMatchObject({ slips: 0, lostThem: true });
        expect(mission.posters).toHaveLength(6);
    });

    it.each([
        ['tears down everything', () => true],
        ['tears down nothing', () => false],
        ['takes the facts for rumours', (fact: boolean) => fact],
    ])('ends for somebody who %s', (_, tears) => {
        const mission = chase(tears);
        expect(mission.slips).toBeGreaterThan(0);
        expect(rules.stageOf(mission)).toBe('card');
        // Each comes back once, in the next part, where there is room for it.
        const back = mission.posters.filter(({ again }) => again);
        expect(new Set(back.map(({ id }) => id)).size).toBe(back.length);
        for (const { slot, stretch } of mission.posters)
            expect(slot).toBeLessThan(stretch === 3 ? 2 : 4);
    });

    it('does not count twice what is torn, nor what is far away', () => {
        const torn = rules.tear(begin(), 0, 0).mission;
        expect(rules.tear(torn, 0, 0).mission).toBe(torn);
        expect(rules.pass(torn, 2).mission).toBe(torn);
        expect(rules.loseThem(torn)).toBe(torn);
    });
});

describe('the letter', () => {
    it('has all it asks for, and one answer', () => {
        const text = letter.map(({ en }) => en).join(' ');
        for (const phrase of phrases) expect(text).toContain(phrase.text);
        let mission = rules.takeCard({
            ...until(),
            chase: true,
            lostThem: true,
        });
        expect(rules.stageOf(mission)).toBe('letter');
        const right = phrases.findIndex(({ reply }) => !reply);
        phrases.forEach((_, i) => {
            if (i !== right) expect(rules.point(mission, i).reply).toBeTruthy();
        });
        mission = rules.point(mission, right).mission;
        expect(rules.stageOf(mission)).toBe('done');
    });
});

it('goes on where it was, in every part', () => {
    const chase = rules.startChase(until());
    const games = [
        rules.fresh(),
        ...ORDER.map((id) => ({ ...until(id), lost: 1.5, spread: 2 })),
        chase,
        { ...chase, stretch: 2 },
    ];
    for (const game of games) {
        rules.save(game);
        expect(rules.load()).toEqual(game);
    }
});

it('has a film of 20 seconds at most, and time to read every line', () => {
    expect(
        film.reduce((sum, { seconds }) => sum + seconds, 0),
    ).toBeLessThanOrEqual(20);
    for (const { seconds, lines, title } of film)
        for (const { at } of lines)
            expect((title ?? seconds) - at).toBeGreaterThan(2);
});

it('never says who it is, and has a meaning for every line', () => {
    const lines = [
        ...Object.values(said),
        ...Object.values(opens),
        ...Object.values(points),
        ...Object.values(originals).map(({ line }) => line),
        ...Object.values(questions).flatMap(({ reply, wrong }) => [
            reply,
            ...wrong.map(({ line }) => line),
        ]),
    ];
    for (const { en, vi, who } of lines) {
        expect(vi, en).not.toBe('');
        expect(who).not.toBe('fox');
        expect(en).not.toMatch(/fox/i);
    }
});
