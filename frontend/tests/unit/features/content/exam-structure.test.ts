import { expect, it } from 'vitest';
import {
    partsOf,
    skeleton,
    typesOf,
    type Skill,
    type TestChoice,
} from '@/features/content/utils/exam-structure';

const skills: Skill[] = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];
const common = { title: 'Skeleton', sourceType: 'COMMUNITY' as const };
const choices: TestChoice[] = (['VSTEP', 'IELTS'] as const).flatMap(
    (examCode) => [
        { ...common, examCode, kind: 'FULL' as const },
        ...skills.map((skill) => ({
            ...common,
            examCode,
            kind: 'SKILL' as const,
            skill,
        })),
        ...partsOf(examCode).map(({ code }) => ({
            ...common,
            examCode,
            kind: 'PART' as const,
            partCode: code,
        })),
    ],
);

/** TestDraftTest sends the same file to the real API. `bun run test -u` writes it. */
it('matches the skeletons the backend checks', async () => {
    const lines = choices.map((choice) => JSON.stringify(skeleton(choice)));
    await expect(`[\n${lines.join(',\n')}\n]\n`).toMatchFileSnapshot(
        '../../../../../backend/src/test/resources/exam-skeletons.json',
    );
});

const counts = (choice: Partial<TestChoice>) =>
    skeleton({
        ...common,
        examCode: 'VSTEP',
        kind: 'FULL',
        ...choice,
    }).sections!.map((section) =>
        section.groups!.reduce((n, g) => n + g.questions!.length, 0),
    );

it('gives a full VSTEP test its official shape', () => {
    expect(counts({})).toEqual([8, 12, 15, 10, 10, 10, 10, 1, 1, 6, 1, 1]);
    const test = skeleton({ ...common, examCode: 'VSTEP', kind: 'FULL' });
    expect(test.durationSeconds).toBe(172 * 60);
    const first = (i: number) =>
        test.sections![i].groups![0].questions![0].number;
    expect([0, 1, 2, 3, 4].map(first)).toEqual([1, 9, 21, 1, 11]);
});

it('splits IELTS reading 13/13/14', () => {
    expect(
        counts({ examCode: 'IELTS', kind: 'SKILL', skill: 'READING' }),
    ).toEqual([13, 13, 14]);
});

it('knows no types for a part the exam does not have', () => {
    expect(typesOf('VSTEP', 'LISTENING_PART_4')).toEqual([]);
    expect(typesOf('VSTEP', 'READING_PASSAGE_1')).toEqual(['MCQ_SINGLE']);
});
