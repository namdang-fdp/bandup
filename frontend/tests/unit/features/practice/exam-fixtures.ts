import type {
    ExamResult,
    ExamSpeaking,
    MockExam,
} from '@/features/practice/api/mock-exams';
import { audio, paper, score } from './fixtures';

export const inSeconds = (seconds: number) =>
    new Date(Date.now() + seconds * 1000).toISOString();

const [listening, reading, writing] = paper().sections;
export const papers = {
    LISTENING: { ...paper(), sections: [{ ...listening, media: [] }] },
    READING: { ...paper(), sections: [reading] },
    WRITING: { ...paper(), sections: [writing] },
};

export const speaking = (
    changes: Partial<ExamSpeaking> = {},
): ExamSpeaking => ({
    state: 'READY',
    access: 'AVAILABLE',
    deadlineAt: inSeconds(86_400),
    sessionId: null,
    endReason: null,
    ...changes,
});

/** A mock exam in its reading part, with half an hour left. */
export const exam = (changes: Partial<MockExam> = {}): MockExam => {
    const skill = changes.skill === undefined ? 'READING' : changes.skill;
    return {
        id: 'e-1',
        testId: 't-1',
        testTitle: 'Chuyến tàu sớm',
        examCode: 'VSTEP',
        stage: 'SECTION',
        skill,
        startedAt: inSeconds(-1800),
        startsAt: inSeconds(-1800),
        deadlineAt: inSeconds(1800),
        submittedAt: null,
        serverNow: new Date().toISOString(),
        sections:
            skill && skill !== 'SPEAKING'
                ? papers[skill].sections.map(({ id, partCode, skill }) => ({
                      sectionId: id,
                      partCode,
                      skill,
                      answers: [],
                  }))
                : [],
        speaking: null,
        ...changes,
    };
};

export const submitted = (changes: Partial<ExamSpeaking> = {}) =>
    exam({
        stage: 'SUBMITTED',
        skill: null,
        startsAt: null,
        deadlineAt: null,
        submittedAt: inSeconds(-1),
        speaking: speaking(changes),
    });

export const recording = (id: string, startedAt: string | null = null) => ({
    mediaId: id,
    sectionId: listening.id,
    startedAt,
});
export const played = (id: string, startedAt = inSeconds(0)) => ({
    mediaId: id,
    url: audio(id).url,
    startedAt,
    serverNow: new Date().toISOString(),
});

const whole = (skill: 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING') =>
    score({ skill, scaledScore: 7, scale: 'VSTEP_10' });
/** Everything has a score. */
export const examResult = (changes: Partial<ExamResult> = {}): ExamResult => ({
    id: 'e-1',
    testId: 't-1',
    testTitle: 'Chuyến tàu sớm',
    examCode: 'VSTEP',
    startedAt: inSeconds(-7200),
    submittedAt: inSeconds(-60),
    takenBefore: false,
    scores: [
        whole('LISTENING'),
        whole('READING'),
        whole('WRITING'),
        whole('SPEAKING'),
    ],
    missing: [],
    overall: { score: 7, scale: 'VSTEP_10', level: 'B2' },
    speaking: speaking({ state: 'GRADED', sessionId: 's-1' }),
    ...changes,
});
