import { describe, expect, it, vi } from 'vitest';
import type {
    PaperGroup,
    PaperSection,
    ResultQuestion,
    Score,
    TestParts,
} from '~/features/tests/api';
import { nameOf, unitsOf } from '~/features/tests/library';
import {
    formatScore,
    markOf,
    scoreText,
    totalOf,
} from '~/features/tests/marks';
import {
    blank,
    countOf,
    isAnswered,
    questionsOf,
    sameAnswer,
    shortEssays,
    type Answer,
} from '~/features/tests/questions';
import { scopeOf } from '~/features/tests/scope';
import { handIn, phaseOf, Unsent } from '~/features/tests/submit';

vi.mock('~/lib/api/client', () => ({ http: {} }));

const section = (
    skill: PaperSection['skill'],
    partCode: string,
    groups: [PaperGroup['questionType'], number, number?][],
): PaperSection => {
    let number = 1;
    return {
        id: partCode,
        skill,
        partCode,
        title: null,
        instructions: null,
        passage: null,
        durationSeconds: null,
        media: [],
        groups: groups.map(([questionType, count, points = 1], i) => ({
            id: `g${i}`,
            questionType,
            instructions: null,
            text: null,
            options: [],
            media: [],
            questions: Array.from({ length: count }, () => {
                const question = {
                    id: `${partCode}-${number}`,
                    number,
                    points,
                    text: null,
                    options: [],
                    media: [],
                };
                number += points;
                return question;
            }),
        })),
    };
};
const typed = (text: string): Answer => ({ ...blank, text });
const picked = (...choices: string[]): Answer => ({ ...blank, choices });

describe('questions', () => {
    it('counts one that asks for two answers as two', () => {
        const items = questionsOf(
            section('READING', 'READING_PASSAGE_1', [
                ['MCQ_SINGLE', 2],
                ['MULTI_RESPONSE', 1, 2],
            ]),
        );
        expect(items.map(({ label }) => label)).toEqual(['1', '2', '3–4']);
        expect(countOf(items)).toBe(4);
    });
    it('knows an empty answer from none', () => {
        expect(isAnswered(typed('  \n'))).toBe(false);
        expect(isAnswered(picked('A'))).toBe(true);
        expect(sameAnswer(undefined, blank)).toBe(true);
        expect(sameAnswer(picked('A', 'C'), picked('C', 'A'))).toBe(true);
        expect(sameAnswer(typed('rice'), typed('Rice'))).toBe(false);
    });
    it('names essays that were begun and are too short', () => {
        const sections = [
            section('WRITING', 'WRITING_TASK_1', [['WRITING_LETTER', 1]]),
            section('WRITING', 'WRITING_TASK_2', [['WRITING_ESSAY', 1]]),
        ];
        const answers = new Map([['WRITING_TASK_1-1', typed('Dear Hoa,')]]);
        expect(shortEssays(sections, answers)).toEqual([
            {
                id: 'WRITING_TASK_1-1',
                partCode: 'WRITING_TASK_1',
                count: 2,
                least: 120,
            },
        ]);
    });
});

describe('handing in', () => {
    const base = {
        pastDeadline: false,
        pastGrace: false,
        openedLate: false,
        state: 'saved' as const,
        unsent: new Map<string, Answer>(),
        stored: new Map([['q1', typed('rice')]]),
    };
    it('happens by itself when the time is up, but not for whoever comes back later', () => {
        expect(phaseOf(base).phase).toBe('open');
        expect(phaseOf({ ...base, pastDeadline: true }).phase).toBe('ending');
        expect(
            phaseOf({
                ...base,
                pastDeadline: true,
                pastGrace: true,
                openedLate: true,
            }).phase,
        ).toBe('stored');
    });
    it('believes the server when the clock here runs behind', () => {
        expect(phaseOf({ ...base, state: 'expired' })).toMatchObject({
            phase: 'ending',
            late: true,
        });
    });
    it('shows first what came too late to count', () => {
        const late = { ...base, pastDeadline: true, pastGrace: true };
        expect(
            phaseOf({ ...late, unsent: new Map([['q1', typed('corn')]]) }),
        ).toMatchObject({ phase: 'lost', missed: ['q1'] });
        // Only a flag was not sent, which costs nothing.
        const flag = { ...typed('rice'), markedForReview: true };
        expect(
            phaseOf({ ...late, unsent: new Map([['q1', flag]]) }).phase,
        ).toBe('ending');
    });
    it('sends every answer before it submits', async () => {
        const steps: string[] = [];
        await handIn({
            late: false,
            flush: async () => !!steps.push('flush'),
            submit: async () => steps.push('submit'),
        });
        expect(steps).toEqual(['flush', 'submit']);
    });
    it('does not submit while an answer could still be sent', async () => {
        const submit = vi.fn(async () => 'result');
        const flush = async () => false;
        await expect(
            handIn({ late: false, flush, submit }),
        ).rejects.toBeInstanceOf(Unsent);
        expect(submit).not.toHaveBeenCalled();
        // Afterwards only what the server has can be handed in.
        expect(await handIn({ late: true, flush, submit })).toBe('result');
    });
});

describe('the library', () => {
    const part = (partCode: string): TestParts['parts'][number] => ({
        sectionId: `id-${partCode}`,
        partCode,
        skill: partCode.split('_')[0] as 'READING',
        title: null,
        topic: null,
        durationSeconds: null,
        questionTypes: ['MCQ_SINGLE'],
    });
    const tests: TestParts[] = ['one', 'two'].map((testId) => ({
        testId,
        title: testId,
        coverUrl: null,
        parts: ['READING_PASSAGE_1', 'READING_PASSAGE_2', 'WRITING_TASK_1'].map(
            part,
        ),
    }));
    const taken = [
        {
            testId: 'one',
            partCode: 'READING_PASSAGE_1',
            rawScore: 7,
            maxScore: 10,
            submittedAt: '2026-12-01T00:00:00Z',
        },
    ];
    it('shows one skill or one part of it, and what was done last', () => {
        const names = (number: number | null) =>
            unitsOf(tests, taken, 'READING', number).map(
                ({ test, part, taken }) =>
                    `${test.testId} ${part.partCode.at(-1)} ${taken?.rawScore ?? '-'}`,
            );
        expect(names(null)).toEqual([
            'one 2 -',
            'two 1 -',
            'two 2 -',
            'one 1 7',
        ]);
        expect(names(1)).toEqual(['two 1 -', 'one 1 7']);
    });
    it('does not call a part by a number', () => {
        expect(nameOf({ title: 'Passage 2' })).toBeNull();
        expect(nameOf({ title: ' The Salt Road ' })).toBe('The Salt Road');
    });
    it('knows when a whole skill was chosen', () => {
        expect(
            scopeOf('VSTEP', [
                'WRITING_TASK_2',
                'WRITING_TASK_1',
                'READING_PASSAGE_1',
            ]).map(({ skill, whole }) => [skill, whole]),
        ).toEqual([
            ['READING', false],
            ['WRITING', true],
        ]);
    });
});

describe('results', () => {
    const question = (more: Partial<ResultQuestion>) =>
        ({
            choices: [],
            text: null,
            correct: false,
            points: 0,
            grading: null,
            gradingRefusal: null,
            ...more,
        }) as ResultQuestion;
    const score = (more: Partial<Score>): Score => ({
        skill: 'READING',
        sectionId: null,
        rawScore: 7,
        maxScore: 10,
        scaledScore: null,
        scale: null,
        estimate: true,
        scoringPolicy: 'v1',
        ...more,
    });
    it('tells a wrong answer from a missing one', () => {
        expect(markOf(question({ choices: ['B'] }))).toBe('wrong');
        expect(markOf(question({ text: ' ' }))).toBe('blank');
        expect(markOf(question({ choices: ['A'], points: 1 }))).toBe('partly');
        expect(markOf(question({ correct: true }))).toBe('right');
        expect(markOf(question({ correct: null, text: 'Dear' }))).toBe(
            'ungraded',
        );
    });
    it('adds up right answers, without the points of writing or of single parts', () => {
        expect(
            totalOf([
                score({}),
                score({ skill: 'LISTENING', rawScore: 5, maxScore: 8 }),
                score({ sectionId: 'x' }),
                score({ skill: 'WRITING', rawScore: 6.5 }),
            ]),
        ).toEqual({ right: 12, total: 18 });
    });
    it('writes a score the way its exam does', () => {
        const vstep = score({ scaledScore: 7, scale: 'VSTEP_10' });
        expect(formatScore(vstep)).toBe('7.0/10');
        expect(
            formatScore(score({ scaledScore: 6.5, scale: 'IELTS_BAND_9' })),
        ).toBe('6.5');
        expect(scoreText(score({}))).toBe('7/10');
        expect(scoreText(score({ skill: 'WRITING', rawScore: 6 }))).toBe(
            '6.0/10',
        );
    });
});
