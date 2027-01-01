// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
    forks,
    questionOf,
    questions,
    said,
    timeline,
    type ItemId,
} from '@/features/journey/street/play-2/data/mission';
import {
    ask,
    canAsk,
    caught,
    fresh,
    goalOf,
    isPuzzle,
    knock,
    load,
    readSlip,
    save,
    turn,
    type Mission,
} from '@/features/journey/street/play-2/logic/mission';
import { sentence } from '@/features/journey/street/logic/sentence';

const inShop = () => knock(readSlip(fresh()), 'shop').mission;
const solve = (mission: Mission, ...ids: ItemId[]) =>
    ids.reduce(
        (now, id) => ask(now, id, questionOf(id).answer).mission,
        mission,
    );
const five = ['tape', 'phone', 'map', 'bell', 'clock'] as const;

it('opens only the gate of the note', () => {
    const flowers = knock(fresh(), 'flowers');
    expect(flowers).toMatchObject({ opens: false, mission: { lost: 1 } });
    expect(flowers.mission.segment).toBe('trail');
    expect(knock(fresh(), 'green').opens).toBe(false);
    expect(knock(fresh(), 'shop')).toMatchObject({
        opens: true,
        mission: { segment: 'shop' },
    });
});

describe('the questions', () => {
    it.each([
        ['clock', 'What time did you arrive?', 'At five past eight.'],
        ['bell', 'Did you ring the bell?', 'Yes. Nobody answered.'],
        [
            'map',
            'Could you tell me where you went after that?',
            'To my next customer, across town.',
        ],
        [
            'phone',
            "You left the parcel at the door, didn't you?",
            'Yes, I did. I swear.',
        ],
        ['tape', "It wasn't open, was it?", 'No! Of course not.'],
        [
            'ribbon',
            "You haven't told me everything, have you?",
            'I... I have to go. Sorry.',
        ],
    ] as const)('%s: %s', (id, text, reply) => {
        const question = questionOf(id);
        expect(sentence(question, question.answer)).toBe(text);
        expect(ask(inShop(), id, question.answer)).toMatchObject({
            right: true,
            reply: { en: reply },
        });
        // Everything you need lies there, and never in the right order.
        for (const piece of question.answer)
            expect(question.pieces).toContain(piece);
        if (question.answer.length > 1)
            expect(
                question.pieces.slice(0, question.answer.length),
            ).not.toEqual(question.answer);
    });

    it.each([
        ['clock', ['you', 'What time'], 'Sorry? What about the time?'],
        ['bell', ['you', 'Did'], 'Sorry? What about the bell?'],
        [
            'map',
            ['Could you tell me', 'where', 'did', 'you', 'go', 'after that?'],
            'You want to know where I went?',
        ],
        [
            'phone',
            ["don't you"],
            "Don't I what? I leave parcels at a lot of doors.",
        ],
        ['phone', ['did you'], "I did! Why do you say I didn't?"],
        ['tape', ["wasn't it"], "Wasn't it what? Who told you it was open?"],
        ['tape', ['is it'], "Now? I don't know. I haven't got it!"],
        ['ribbon', ["haven't you"], "Haven't I what?"],
        ['ribbon', ['did you'], "Did I what? You're confusing me."],
    ] as const)('%s with %j is misunderstood', (id, pieces, reply) => {
        const first = ask(inShop(), id, pieces);
        expect(first).toMatchObject({
            right: false,
            help: false,
            reply: { en: reply },
        });
        expect(first.mission.solved).toEqual([]);
        expect(ask(first.mission, id, pieces).help).toBe(true);
    });

    it('takes five in any order, then the last', () => {
        let mission = inShop();
        for (const id of five) {
            expect(canAsk(mission, 'ribbon')).toBe(false);
            expect(canAsk(mission, id)).toBe(true);
            mission = solve(mission, id);
            expect(canAsk(mission, id)).toBe(false);
        }
        expect(canAsk(mission, 'ribbon')).toBe(true);
        expect(mission.segment).toBe('shop');
        expect(solve(mission, 'ribbon').segment).toBe('chase');
        expect(questions).toHaveLength(6);
    });
});

describe('the chase', () => {
    const running = () => solve(inShop(), ...five, 'ribbon');

    it('goes on only past the right turn', () => {
        let mission = running();
        for (const { right, wrong } of forks) {
            const { fork, lost } = mission;
            for (const branch of wrong) mission = turn(mission, branch);
            expect(mission).toMatchObject({ fork, lost: lost + wrong.length });
            expect(caught(mission).segment).toBe('chase');
            mission = turn(mission, right);
            expect(mission.fork).toBe(fork + 1);
        }
        expect(caught(mission).segment).toBe('done');
    });

    it('has no forks before it starts', () => {
        expect(turn(inShop(), 'stall').fork).toBe(0);
    });
});

it('is still there after a reload', () => {
    expect(load()).toEqual(fresh());
    const mission = solve(inShop(), 'tape', 'clock');
    save({ ...mission, time: 80 });
    expect(load()).toEqual({ ...mission, time: 80 });
    localStorage.setItem('bandup.journey.street', '{"v":0}');
    expect(load()).toEqual(fresh());
});

describe('what you are doing', () => {
    it('is named at every step', () => {
        const mission = readSlip(fresh());
        expect(goalOf(fresh())).toBe('prints');
        expect(goalOf(mission)).toBe('shop');
        expect(goalOf(inShop())).toBe('ask');
        expect(goalOf(inShop(), true)).toBe('cover');
        expect(goalOf(solve(inShop(), ...five))).toBe('bag');
        const running = solve(inShop(), ...five, 'ribbon');
        expect(goalOf(running)).toBe('chase');
        expect(goalOf({ ...running, segment: 'done' })).toBeUndefined();
    });

    it('fills the evening with the five answers', () => {
        const from = timeline.flatMap(({ from }) => from ?? []);
        expect(from.toSorted()).toEqual([...five].toSorted());
        expect(timeline.filter(({ open }) => open)).toHaveLength(1);
    });
});

it('gives the meaning of a call only when you have understood it', () => {
    const mission = solve(inShop(), ...five, 'ribbon');
    const [first, second] = forks;
    expect(isPuzzle(mission, first.call)).toBe(true);
    const next = turn(mission, first.right);
    expect(isPuzzle(next, first.call)).toBe(false);
    expect(isPuzzle(next, second.call)).toBe(true);
    expect(isPuzzle(mission, said.linked)).toBe(false);
    // Where Nam goes is always for you to find out.
    expect(isPuzzle(mission, said.goes.door)).toBe(true);
});
