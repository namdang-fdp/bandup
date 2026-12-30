import type {
    Try,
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
    answerSeconds: 40,
    measures: {
        words: 3,
        wordsPerMinute: 96,
        longPauses: 0,
        fillers: 0,
        weakWords: ['live'],
    },
    feedback: null,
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
        // Graded before there was feedback on single answers.
        answers: null,
        weakestTurn: null,
        readAloud: false,
    },
    ...changes,
});

export const feedback = (
    changes: Partial<NonNullable<Answer['feedback']>> = {},
): NonNullable<Answer['feedback']> => ({
    reasons: [{ quote: 'I live here', comment: 'Đúng ý nhưng quá ngắn.' }],
    next: ['Thêm một chi tiết về khu bạn ở.'],
    corrections: [
        {
            quote: 'live here',
            replacement: 'live near here',
            explanation: 'Rõ hơn.',
        },
    ],
    better: 'I live near here, by the lake.',
    ...changes,
});

/** Graded with feedback on every answer. The second question is the weakest. */
export const explained = (
    changes: Partial<Session> = {},
    grading: Partial<NonNullable<Session['grading']>> = {},
) => {
    const base = session();
    return session({
        answers: [
            answer({ feedback: feedback() }),
            answer({
                turn: 4,
                partCode: 'SPEAKING_PART_2',
                question: 'Which one?',
                recordingUrl: '/4.mp3',
                feedback: feedback({ next: ['Chọn ngay một phương án.'] }),
            }),
        ],
        grading: {
            ...base.grading!,
            answers: 'SUCCEEDED',
            weakestTurn: 4,
            readAloud: true,
            ...grading,
        },
        ...changes,
    });
};

export const again = (changes: Partial<Try> = {}): Try => ({
    id: 'y-1',
    turn: 4,
    status: 'SUCCEEDED',
    seconds: 6,
    phrases: answer().phrases,
    measures: {
        words: 20,
        wordsPerMinute: 121,
        longPauses: 1,
        fillers: 0,
        weakWords: [],
    },
    improved: 'Bạn nói liền mạch hơn.',
    missing: 'Còn thiếu một ví dụ.',
    recordingUrl: '/y-1.wav',
    createdAt: '2026-12-26T09:00:00Z',
    ...changes,
});
