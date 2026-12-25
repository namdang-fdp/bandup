import type {
    Analysis,
    Progress,
    Signal,
    SkillProgress,
} from '@/features/analytics/api/analytics';

export const signal = (
    questionId: string,
    changes: Partial<Signal> = {},
): Signal => ({
    questionId,
    skill: 'READING',
    correct: true,
    inferred: 'SURE',
    confirmed: null,
    signs: [],
    changeCount: 0,
    revisitCount: 0,
    totalTimeMs: null,
    medianMs: null,
    ...changes,
});

export const analysis = (
    signals: Signal[],
    changes: Partial<Analysis> = {},
): Analysis => ({
    attemptId: 'a-1',
    status: 'READY',
    confirmation: 'OPEN',
    signals,
    ...changes,
});

export const skill = (changes: Partial<SkillProgress> = {}): SkillProgress => ({
    skill: 'LISTENING',
    points: [
        {
            attemptId: 'a-1',
            submittedAt: '2026-10-01T03:00:00Z',
            score: 4.5,
            sureRatio: null,
        },
        {
            attemptId: 'a-2',
            submittedAt: '2026-12-20T03:00:00Z',
            score: 5.5,
            sureRatio: 0.65,
        },
    ],
    sureRatio: 0.65,
    weak: {
        status: 'FOUND',
        partCode: 'LISTENING_PART_2',
        right: 9,
        total: 24,
        moreQuestions: 0,
        moreAttempts: 0,
    },
    readiness: null,
    start: null,
    ...changes,
});

export const progress = (
    skills: SkillProgress[],
    changes: Partial<Progress> = {},
): Progress => ({ exam: 'VSTEP', exams: ['VSTEP'], skills, ...changes });
