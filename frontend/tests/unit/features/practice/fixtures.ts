import type {
    Attempt,
    AttemptSummary,
    Paper,
    PaperGroup,
    PaperQuestion,
    PaperSection,
    Score,
} from '@/features/practice/api/attempts';

const options = (texts: Record<string, string>) =>
    Object.entries(texts).map(([key, text]) => ({ key, text }));

export const question = (
    number: number,
    changes: Partial<PaperQuestion> = {},
): PaperQuestion => ({
    id: `q-${number}`,
    number,
    text: `Câu hỏi số ${number}?`,
    points: 1,
    options: options({ A: 'Ga tàu', B: 'Bến xe', C: 'Sân bay', D: 'Cảng' }),
    media: [],
    ...changes,
});

export const group = (
    questionType: PaperGroup['questionType'],
    questions: PaperQuestion[],
    changes: Partial<PaperGroup> = {},
): PaperGroup => ({
    id: `g-${questions[0].id}`,
    questionType,
    instructions: null,
    text: null,
    options: [],
    media: [],
    questions,
    ...changes,
});

export const section = (
    partCode: string,
    groups: PaperGroup[],
    changes: Partial<PaperSection> = {},
): PaperSection => ({
    id: `s-${partCode}`,
    partCode,
    skill: partCode.split('_')[0] as PaperSection['skill'],
    title: null,
    instructions: null,
    durationSeconds: null,
    passage: null,
    media: [],
    groups,
    ...changes,
});

export const audio = (id: string) => ({
    id,
    kind: 'AUDIO' as const,
    mimeType: 'audio/mpeg',
    url: `https://files.test/${id}.mp3`,
});

/** Listening 1-2, reading 1-2 and one letter. */
export const paper = (changes: Partial<Paper> = {}): Paper => ({
    id: 't-1',
    examCode: 'VSTEP',
    kind: 'FULL',
    title: 'Chuyến tàu sớm',
    description: null,
    durationSeconds: 3600,
    sections: [
        section(
            'LISTENING_PART_1',
            [
                group('MCQ_SINGLE', [
                    question(1, { id: 'l-1' }),
                    question(2, { id: 'l-2' }),
                ]),
            ],
            { media: [audio('m-1')] },
        ),
        section(
            'READING_PASSAGE_1',
            [
                group('MCQ_SINGLE', [
                    question(1, { id: 'r-1' }),
                    question(2, { id: 'r-2' }),
                ]),
            ],
            { title: 'Nhà ga cũ', passage: 'Nhà ga mở cửa lúc năm giờ.' },
        ),
        section('WRITING_TASK_1', [
            group('WRITING_LETTER', [
                question(1, {
                    id: 'w-1',
                    text: 'Viết thư cho bạn.',
                    options: [],
                }),
            ]),
        ]),
    ],
    ...changes,
});

export const saved = (
    questionId: string,
    changes: Partial<Attempt['sections'][number]['answers'][number]> = {},
) => ({
    questionId,
    choices: [],
    text: null,
    markedForReview: false,
    answeredAt: '2026-12-24T01:00:00Z',
    ...changes,
});

/** An open attempt at `paper()`, with nothing answered. */
export const attempt = (changes: Partial<Attempt> = {}): Attempt => ({
    id: 'a-1',
    testId: 't-1',
    examCode: 'VSTEP',
    mode: 'PRACTICE',
    status: 'IN_PROGRESS',
    startedAt: '2026-12-24T01:00:00Z',
    deadlineAt: null,
    submittedAt: null,
    sections: paper().sections.map(({ id, partCode, skill }) => ({
        sectionId: id,
        partCode,
        skill,
        answers: [],
    })),
    ...changes,
});

export const summary = (
    changes: Partial<AttemptSummary> = {},
): AttemptSummary => ({
    id: 'a-1',
    testId: 't-1',
    testTitle: 'Chuyến tàu sớm',
    examCode: 'VSTEP',
    mode: 'PRACTICE',
    status: 'IN_PROGRESS',
    partCodes: ['READING_PASSAGE_1'],
    scores: [],
    startedAt: '2026-12-24T01:00:00Z',
    deadlineAt: null,
    submittedAt: null,
    ...changes,
});

export const score = (changes: Partial<Score> = {}): Score => ({
    skill: 'READING',
    sectionId: null,
    rawScore: 7,
    maxScore: 10,
    scaledScore: null,
    scale: null,
    scoringPolicy: 'VSTEP_V1',
    estimate: true,
    ...changes,
});
