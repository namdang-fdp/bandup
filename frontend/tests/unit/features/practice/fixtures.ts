import type {
    Attempt,
    AttemptWords,
    DeckWord,
    PartDeck,
    SavedWord,
    AttemptResult,
    AttemptSummary,
    Grading,
    Paper,
    PaperGroup,
    PaperQuestion,
    PaperSection,
    ResultQuestion,
    Score,
} from '@/features/practice/api/attempts';
import type { Clip } from '@/features/practice/api/library';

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
    aiGenerated: false,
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

export const graded = (
    questionId: string,
    changes: Partial<ResultQuestion> = {},
): ResultQuestion => ({
    questionId,
    answers: ['A'],
    choices: ['A'],
    text: null,
    correct: true,
    points: 1,
    maxPoints: 1,
    explanationVi: null,
    explanationEn: null,
    evidence: [],
    grading: null,
    gradingRefusal: null,
    ...changes,
});
export const wrong = { choices: ['B'], correct: false, points: 0 };
export const skipped = { choices: [], correct: false, points: 0 };
export const ungraded = {
    answers: [],
    choices: [],
    text: 'Dear Lan',
    correct: null,
    points: null,
};

/** The result of `paper()`: listening 1 right and 1 wrong, reading 1 left out and 1 right. */
export const result = (
    changes: Partial<AttemptResult> = {},
    questions: Record<string, Partial<ResultQuestion>> = {
        'l-2': wrong,
        'r-1': skipped,
        'w-1': ungraded,
    },
    of = paper(),
): AttemptResult => ({
    attemptId: 'a-1',
    testId: 't-1',
    examCode: 'VSTEP',
    status: 'GRADED',
    submittedAt: '2026-12-24T01:40:00Z',
    testRemoved: false,
    scores: [
        score({ skill: 'LISTENING', rawScore: 1, maxScore: 2 }),
        score({ rawScore: 1, maxScore: 2 }),
    ],
    ungradedSkills: ['WRITING'],
    previous: [],
    sections: of.sections.map(({ id, partCode, skill, groups }) => ({
        sectionId: id,
        partCode,
        skill,
        transcript: null,
        groups: groups.map((group) => ({
            groupId: group.id,
            transcript: null,
            questions: group.questions.map((question) =>
                graded(question.id, questions[question.id]),
            ),
        })),
    })),
    ...changes,
});

/** A lesson of the library that nobody practised yet. */
export const clip = (id: string, changes: Partial<Clip> = {}): Clip => ({
    id,
    source: 'LESSON',
    title: 'A Clean Slate',
    testTitle: null,
    partCode: null,
    topic: 'IDIOM',
    level: 'B1',
    mediaKind: 'VIDEO',
    posterUrl: null,
    durationMs: 60_000,
    timed: true,
    sentenceCount: 12,
    dictationDone: 0,
    shadowingDone: 0,
    lastPractisedAt: null,
    ...changes,
});

export const grading = (changes: Partial<Grading> = {}): Grading => ({
    status: 'QUEUED',
    maxScore: 10,
    score: null,
    criteria: [],
    feedback: null,
    requestedAt: new Date().toISOString(),
    completedAt: null,
    ...changes,
});

export const feedback = (
    changes: Partial<NonNullable<Grading['feedback']>> = {},
): NonNullable<Grading['feedback']> => ({
    summary: 'Thư rõ ý.',
    strengths: ['Mở thư đúng cách'],
    corrections: [],
    ignored: [],
    upgrade: null,
    phrases: [],
    ...changes,
});

export const succeeded = (changes: Partial<Grading> = {}) =>
    grading({
        status: 'SUCCEEDED',
        score: 6,
        criteria: (
            ['TASK', 'ORGANISATION', 'VOCABULARY', 'GRAMMAR'] as const
        ).map((code) => ({ code, score: 6, comment: `Nhận xét ${code}` })),
        feedback: feedback(),
        ...changes,
    });

/** One or two writing parts and nothing else. */
export const writing = (parts = 1): Paper =>
    paper({
        sections: [1, 2]
            .slice(0, parts)
            .map((number) =>
                section(`WRITING_TASK_${number}`, [
                    group(number === 1 ? 'WRITING_LETTER' : 'WRITING_ESSAY', [
                        question(1, { id: `w-${number}`, options: [] }),
                    ]),
                ]),
            ),
    });

/** A word of the deck of a part, at its place in the passage. */
export const deckWord = (
    term: string,
    start: number | null,
    changes: Partial<DeckWord> = {},
): DeckWord => ({
    cardId: `k-${term}`,
    term,
    meaningVi: `nghĩa ${term}`,
    partOfSpeech: 'noun',
    ipa: `/${term}/`,
    start,
    end: start === null ? null : start + term.length,
    saved: false,
    known: false,
    ...changes,
});

export const partDeck = (changes: Partial<PartDeck> = {}): PartDeck => ({
    partCode: 'READING_PASSAGE_1',
    deckId: 'd-shared',
    title: 'Chuyến phà cũ',
    itemCount: 13,
    knownCount: 4,
    savedDeckId: null,
    words: [],
    ...changes,
});

export const savedWord = (
    term: string,
    changes: Partial<SavedWord> = {},
): SavedWord => ({
    id: `w-${term}`,
    partCode: 'READING_PASSAGE_1',
    term,
    sentence: `Here is ${term}.`,
    start: term.length,
    status: 'READY',
    meaningVi: `nghĩa ${term}`,
    partOfSpeech: null,
    ipa: null,
    byAi: false,
    deckId: 'd-mine',
    deckTitle: 'Từ tôi đã lưu',
    needsCheck: false,
    senses: [],
    ...changes,
});

export const attemptWords = (
    changes: Partial<AttemptWords> = {},
): AttemptWords => ({
    saved: [],
    decks: [],
    deckFull: false,
    highlights: 0,
    notes: 0,
    ...changes,
});
