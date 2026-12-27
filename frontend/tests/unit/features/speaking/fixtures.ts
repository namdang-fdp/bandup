import type {
    Answer,
    ExaminerInfo,
    Session,
    Voice,
} from '@/features/speaking/api/speaking';

export const word = (text: string, offsetMs = 0, accuracy = 90) => ({
    text,
    offsetMs,
    durationMs: 300,
    accuracy,
});

export const answer = (changes: Partial<Answer> = {}): Answer => ({
    turn: 2,
    partCode: 'SPEAKING_PART_1',
    question: 'Where do you live?',
    followUp: false,
    seconds: 4,
    phrases: [
        {
            text: 'I live here.',
            offsetMs: 0,
            durationMs: 1000,
            words: [word('i'), word('live', 350, 40), word('here', 700)],
        },
    ],
    recordingUrl: '/2.mp3',
    recordingExpiresAt: '2027-01-25T08:00:00Z',
    ...changes,
});

export const examiner = (
    changes: Partial<ExaminerInfo> = {},
): ExaminerInfo => ({
    id: 'e-1',
    name: 'Cô Lan',
    voice: 'en-GB-SoniaNeural',
    shared: true,
    mine: false,
    status: 'READY',
    error: null,
    modelUrl: '/lan.vrm',
    modelBytes: 10,
    portraitUrl: '/lan.webp',
    createdAt: '2026-12-26T08:00:00Z',
    ...changes,
});

export const voices: Voice[] = [
    {
        code: 'en-US-JennyNeural',
        name: 'Jenny',
        locale: 'en-US',
        gender: 'FEMALE',
    },
    { code: 'en-US-GuyNeural', name: 'Guy', locale: 'en-US', gender: 'MALE' },
    {
        code: 'en-GB-SoniaNeural',
        name: 'Sonia',
        locale: 'en-GB',
        gender: 'FEMALE',
    },
    { code: 'en-GB-RyanNeural', name: 'Ryan', locale: 'en-GB', gender: 'MALE' },
];

export const session = (changes: Partial<Session> = {}): Session => ({
    id: 's-1',
    testId: 't-1',
    testTitle: 'Nói VSTEP',
    examCode: 'VSTEP',
    mode: 'EXAM',
    partCodes: ['SPEAKING_PART_1', 'SPEAKING_PART_2'],
    complete: false,
    status: 'ENDED',
    endReason: 'COMPLETED',
    maxSeconds: 900,
    seconds: 312,
    createdAt: '2026-12-26T08:00:00Z',
    endedAt: '2026-12-26T08:05:12Z',
    examiner: null,
    voice: 'en-GB-SoniaNeural',
    room: 'EXAM',
    answers: [answer()],
    measures: {
        words: 60,
        wordsPerMinute: 118,
        longPauses: 2,
        fillers: 1,
        weakWords: ['live'],
    },
    grading: {
        status: 'SUCCEEDED',
        score: 6.5,
        maxScore: 10,
        criteria: [
            { code: 'GRAMMAR', score: 6, comment: 'Đúng thì.' },
            { code: 'CONTENT', score: 7, comment: 'Đủ ý.' },
        ],
        feedback: {
            summary: 'Bạn nói rõ ý.',
            strengths: ['Trả lời đúng câu hỏi.'],
            corrections: [
                {
                    quote: 'I live here since',
                    replacement: 'I have lived here since',
                    explanation: 'Dùng thì hoàn thành.',
                },
            ],
            upgrade: null,
            phrases: [],
            ignored: [],
        },
    },
    ...changes,
});
