import type { components } from '@/lib/api/schema';

type SaveTest = components['schemas']['SaveTestRequest'];
type TestDraft = components['schemas']['TestDraftResponse'];

/**
 * What a new test looks like, and which kinds of questions a part takes. The rules themselves stay
 * in ExamPolicy (Java): exam-skeletons.json is tested on both sides, so the two cannot drift apart.
 */
export type ExamCode = TestDraft['examCode'];
export type QuestionType =
    TestDraft['sections'][number]['groups'][number]['questionType'];
export type Skill = TestDraft['sections'][number]['skill'];
export type TestKind = TestDraft['kind'];
export const topics = [
    'EDUCATION',
    'ENVIRONMENT',
    'TECHNOLOGY',
    'HEALTH',
    'TRAVEL',
    'FAMILY',
    'WORK',
    'SOCIETY',
    'CULTURE',
    'SCIENCE',
    'HISTORY',
    'NATURE',
    'OTHER',
] as const satisfies TestDraft['topic'][];
export type TestTopic = (typeof topics)[number];
export const difficulties = [
    'EASY',
    'MEDIUM',
    'HARD',
] as const satisfies TestDraft['difficulty'][];
type Section = NonNullable<SaveTest['sections']>[number];
type Group = NonNullable<Section['groups']>[number];
type Question = NonNullable<Group['questions']>[number];

type Part = {
    code: string;
    skill: Skill;
    minutes: number;
    /** The first one is the default. */
    types: QuestionType[];
    /** Groups of a new test: kind and number of questions. */
    groups: [QuestionType, number][];
};

const heard: QuestionType[] = [
    'MCQ_SINGLE',
    'MULTI_RESPONSE',
    'COMPLETION',
    'SENTENCE_COMPLETION',
    'SHORT_ANSWER',
    'MATCHING_FEATURES',
    'MATCHING_INFORMATION',
    'MATCHING_SENTENCE_ENDINGS',
    'DIAGRAM_LABELING',
];
const read: QuestionType[] = [
    'MCQ_SINGLE',
    'MULTI_RESPONSE',
    'TRUE_FALSE_NOT_GIVEN',
    'YES_NO_NOT_GIVEN',
    'MATCHING_HEADINGS',
    'MATCHING_INFORMATION',
    'MATCHING_FEATURES',
    'MATCHING_SENTENCE_ENDINGS',
    'COMPLETION',
    'SENTENCE_COMPLETION',
    'SHORT_ANSWER',
    'DIAGRAM_LABELING',
];

function part(
    code: string,
    minutes: number,
    groups: [QuestionType, number][],
    types: QuestionType[] = [groups[0][0]],
): Part {
    return {
        code,
        skill: code.split('_')[0] as Skill,
        minutes,
        types,
        groups,
    };
}

const exams: Record<ExamCode, Part[]> = {
    VSTEP: [
        part('LISTENING_PART_1', 10, [['MCQ_SINGLE', 8]]),
        part('LISTENING_PART_2', 13, [
            ['MCQ_SINGLE', 4],
            ['MCQ_SINGLE', 4],
            ['MCQ_SINGLE', 4],
        ]),
        part('LISTENING_PART_3', 17, [
            ['MCQ_SINGLE', 5],
            ['MCQ_SINGLE', 5],
            ['MCQ_SINGLE', 5],
        ]),
        part('READING_PASSAGE_1', 15, [['MCQ_SINGLE', 10]]),
        part('READING_PASSAGE_2', 15, [['MCQ_SINGLE', 10]]),
        part('READING_PASSAGE_3', 15, [['MCQ_SINGLE', 10]]),
        part('READING_PASSAGE_4', 15, [['MCQ_SINGLE', 10]]),
        part('WRITING_TASK_1', 20, [['WRITING_LETTER', 1]]),
        part('WRITING_TASK_2', 40, [['WRITING_ESSAY', 1]]),
        part('SPEAKING_PART_1', 3, [
            ['SPEAKING_INTERACTION', 3],
            ['SPEAKING_INTERACTION', 3],
        ]),
        part('SPEAKING_PART_2', 4, [['SPEAKING_SOLUTION', 1]]),
        part('SPEAKING_PART_3', 5, [['SPEAKING_TOPIC', 1]]),
    ],
    IELTS: [
        part('LISTENING_PART_1', 7, [['COMPLETION', 10]], heard),
        part(
            'LISTENING_PART_2',
            7,
            [
                ['MCQ_SINGLE', 5],
                ['MATCHING_FEATURES', 5],
            ],
            heard,
        ),
        part('LISTENING_PART_3', 8, [['MCQ_SINGLE', 10]], heard),
        part('LISTENING_PART_4', 8, [['COMPLETION', 10]], heard),
        part(
            'READING_PASSAGE_1',
            20,
            [
                ['TRUE_FALSE_NOT_GIVEN', 7],
                ['COMPLETION', 6],
            ],
            read,
        ),
        part(
            'READING_PASSAGE_2',
            20,
            [
                ['MATCHING_HEADINGS', 7],
                ['SHORT_ANSWER', 6],
            ],
            read,
        ),
        part(
            'READING_PASSAGE_3',
            20,
            [
                ['MCQ_SINGLE', 7],
                ['YES_NO_NOT_GIVEN', 7],
            ],
            read,
        ),
        part(
            'WRITING_TASK_1',
            20,
            [['WRITING_TASK1_ACADEMIC', 1]],
            ['WRITING_TASK1_ACADEMIC', 'WRITING_TASK1_GENERAL'],
        ),
        part('WRITING_TASK_2', 40, [['WRITING_TASK2', 1]]),
        part('SPEAKING_PART_1', 5, [['SPEAKING_PART1', 4]]),
        part('SPEAKING_PART_2', 4, [['SPEAKING_PART2', 1]]),
        part('SPEAKING_PART_3', 5, [['SPEAKING_PART3', 4]]),
    ],
};

export const partsOf = (examCode: ExamCode) => exams[examCode];

/** Empty for a part the exam does not have, which a JSON file may name. */
export const typesOf = (examCode: ExamCode, partCode: string) =>
    exams[examCode].find(({ code }) => code === partCode)?.types ?? [];

/** 0 for a part the exam does not have. */
export const minutesOf = (examCode: ExamCode, partCode: string) =>
    exams[examCode].find(({ code }) => code === partCode)?.minutes ?? 0;

const words: Partial<Record<QuestionType, number>> = {
    WRITING_LETTER: 120,
    WRITING_ESSAY: 250,
    WRITING_TASK1_ACADEMIC: 150,
    WRITING_TASK1_GENERAL: 150,
    WRITING_TASK2: 250,
};

/** The least number of words the exam asks for. */
export const minWords = (type: QuestionType) => words[type] ?? null;

/** ONE and MANY pick options, TEXT is typed, OPEN is graded elsewhere. */
export function shapeOf(type: QuestionType): 'ONE' | 'MANY' | 'TEXT' | 'OPEN' {
    if (type === 'MULTI_RESPONSE') return 'MANY';
    if (/^(WRITING|SPEAKING)_/.test(type)) return 'OPEN';
    return /COMPLETION$|^SHORT_ANSWER$|^DIAGRAM/.test(type) ? 'TEXT' : 'ONE';
}

/** How many numbers a question takes: "Questions 9-10" is one that asks for two answers. */
export const slotsOf = (type: QuestionType, points: number) =>
    shapeOf(type) === 'MANY' ? Math.max(1, points) : 1;

/** Where the options of a question live. */
export function optionsOf(
    type: QuestionType,
): 'own' | 'group' | 'fixed' | 'none' {
    if (type.startsWith('MATCHING_')) return 'group';
    if (fixedKeys(type).length) return 'fixed';
    return ['MCQ_SINGLE', 'MULTI_RESPONSE', 'SPEAKING_SOLUTION'].includes(type)
        ? 'own'
        : 'none';
}

export function fixedKeys(type: QuestionType) {
    if (type === 'TRUE_FALSE_NOT_GIVEN') return ['TRUE', 'FALSE', 'NOT_GIVEN'];
    if (type === 'YES_NO_NOT_GIVEN') return ['YES', 'NO', 'NOT_GIVEN'];
    return [];
}

export type OptionText = { key: string; text: string };

/** The options a question is answered with: its own, else those of its group. */
export function choicesOf(
    type: QuestionType,
    own: OptionText[],
    shared: OptionText[],
): OptionText[] {
    const fixed = fixedKeys(type);
    if (fixed.length) return fixed.map((key) => ({ key, text: '' }));
    return own.length ? own : shared;
}

/** Where an author may say a test comes from. */
export const sources = ['COMMUNITY', 'BOOK', 'OFFICIAL_SAMPLE'] as const;

export const letters = 'ABCDEFGHIJKL';

export const blankOptions = (count: number) =>
    [...letters.slice(0, count)].map((key) => ({ key, text: '' }));

function ownOptions(type: QuestionType) {
    if (optionsOf(type) !== 'own') return [];
    return blankOptions(
        { MULTI_RESPONSE: 5, SPEAKING_SOLUTION: 3 }[type as string] ?? 4,
    );
}

export const blankQuestion = (
    type: QuestionType,
    number: number,
): Question => ({
    number,
    prompt: { text: '', options: ownOptions(type) },
});

export const blankGroup = (
    type: QuestionType,
    questions: number,
    number: number,
): Group => ({
    questionType: type,
    content: {
        // One more than there are questions, so the last one is not a giveaway.
        options:
            optionsOf(type) === 'group'
                ? blankOptions(Math.min(letters.length, questions + 1))
                : [],
    },
    questions: Array.from({ length: questions }, (_, i) =>
        blankQuestion(type, number + i),
    ),
});

/** `from` is the number of the first question. */
export function blankSection({ code, groups }: Part, from: number): Section {
    let number = from;
    return {
        partCode: code,
        groups: groups.map(([type, count]) => {
            const group = blankGroup(type, count, number);
            number += count;
            return group;
        }),
    };
}

const questionCount = (part: Part) =>
    part.groups.reduce((sum, [, count]) => sum + count, 0);

export type TestChoice = {
    examCode: ExamCode;
    kind: TestKind;
    /** For kind SKILL. */
    skill?: Skill;
    /** For kind PART. */
    partCode?: string;
    title: string;
    sourceType: SaveTest['sourceType'];
    sourceRef?: string;
};

/** A new test with every part and question in place, ready to be filled in. */
export function skeleton(choice: TestChoice): SaveTest {
    const { examCode, kind, skill, partCode, title, sourceType, sourceRef } =
        choice;
    const parts = exams[examCode].filter(
        (part) =>
            kind === 'FULL' ||
            (kind === 'SKILL' ? part.skill === skill : part.code === partCode),
    );
    return {
        examCode,
        kind,
        title,
        sourceType,
        sourceRef,
        durationSeconds: parts.reduce((sum, p) => sum + p.minutes, 0) * 60,
        sections: parts.map((part, i) =>
            blankSection(
                part,
                parts
                    .slice(0, i)
                    .filter((before) => before.skill === part.skill)
                    .reduce((sum, before) => sum + questionCount(before), 1),
            ),
        ),
    };
}
