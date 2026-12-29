import type { TestPart, TestParts } from '@/features/practice/api/attempts';

export const part = (
    sectionId: string,
    partCode: string,
    changes: Partial<TestPart> = {},
): TestPart => ({
    sectionId,
    partCode,
    skill: partCode.split('_')[0] as TestPart['skill'],
    title: null,
    topic: null,
    durationSeconds: null,
    questionTypes: ['COMPLETION'],
    ...changes,
});

/** A listening part and the first two passages. */
export const paper = (testId: string, title: string): TestParts => ({
    testId,
    title,
    coverUrl: null,
    parts: [
        part(`${testId}-l`, 'LISTENING_PART_1'),
        part(`${testId}-1`, 'READING_PASSAGE_1', { title: `Urban ${testId}` }),
        part(`${testId}-2`, 'READING_PASSAGE_2', {
            title: `Space ${testId}`,
            questionTypes: ['SHORT_ANSWER'],
        }),
    ],
});
