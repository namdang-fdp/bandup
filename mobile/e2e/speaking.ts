import type { components } from '~/lib/api/schema';
import type { Answer, Request } from './routes';
import { essayUses } from './tests';

type Schemas = components['schemas'];
type Session = Schemas['SpeakingSessionResponse'];

const testId = '6b2c0000-0000-4000-8000-000000000001';
export const speakingId = '5a1b0000-0000-4000-8000-000000000001';
const section = '6b2c0000-0000-4000-8000-000000000011';
const origin = `http://localhost:${process.env.PORT ?? 4010}`;

const summary: Schemas['TestSummaryResponse'] = {
    aiGenerated: false,
    coverUrl: null,
    difficulty: 'MEDIUM',
    durationSeconds: 300,
    examCode: 'VSTEP',
    id: testId,
    kind: 'SKILL',
    publishedAt: '2026-11-02T02:00:00Z',
    skills: ['SPEAKING'],
    title: 'VSTEP Speaking: Weekend plans',
    topic: 'OTHER',
};
const examiner: Schemas['ExaminerResponse'] = {
    createdAt: '2026-11-02T02:00:00Z',
    error: null,
    id: '7c3d0000-0000-4000-8000-000000000001',
    mine: false,
    modelBytes: null,
    modelUrl: null,
    name: 'Emma',
    portraitUrl: `${origin}/media/examiner.webp`,
    shared: true,
    status: 'READY',
    voice: 'en-GB-SoniaNeural',
};
const measures = {
    fillers: 1,
    longPauses: 1,
    weakWords: ['usually'],
    words: 42,
    wordsPerMinute: 104,
};

let session: Session | null = null;
let turn: Schemas['SpeakingQueueResponse'] | null = null;
let used = 0;
let asked = 0;

/** What the socket of Spring says about the queue. */
export const queue = {
    get: () => turn,
    /** A place is free. */
    call() {
        if (!turn) return null;
        turn = {
            ...turn,
            state: 'CALLED',
            place: 0,
            minutes: 0,
            calledUntil: new Date(Date.now() + 60_000).toISOString(),
        };
        return turn;
    },
};
export const speaking = {
    /** Whether the room lets the learner in. */
    invited: () => turn?.state === 'CALLED' || session?.status === 'LIVE',
    entered() {
        turn = null;
        if (session) session = { ...session, status: 'LIVE' };
    },
    ended(endReason: Session['endReason']) {
        if (!session) return;
        session = {
            ...session,
            status: 'ENDED',
            endReason,
            endedAt: new Date().toISOString(),
            seconds: 180,
            measures,
            grading: {
                answers: 'QUEUED',
                criteria: [],
                feedback: null,
                maxScore: 10,
                readAloud: false,
                score: null,
                status: 'QUEUED',
                weakestTurn: null,
            },
        };
    },
};

function graded(session: Session): Session {
    const comment = 'Bạn dùng câu ngắn và đúng, chưa có nhiều câu ghép.';
    return {
        ...session,
        grading: {
            answers: 'SUCCEEDED',
            criteria: (
                [
                    ['GRAMMAR', 6],
                    ['VOCABULARY', 6.5],
                    ['PRONUNCIATION', 7],
                    ['FLUENCY', 5.5],
                    ['CONTENT', 6],
                ] as const
            ).map(([code, score]) => ({ code, score, comment })),
            feedback: {
                corrections: [],
                ignored: [],
                phrases: [],
                strengths: [],
                summary: 'Bạn trả lời đúng câu hỏi và nói khá đều.',
                upgrade: null,
            },
            maxScore: 10,
            readAloud: false,
            score: 6.2,
            status: 'SUCCEEDED',
            weakestTurn: 1,
        },
        answers: [
            {
                answerSeconds: 60,
                followUp: false,
                measures,
                partCode: 'SPEAKING_PART_1',
                phrases: [
                    {
                        durationMs: 4000,
                        offsetMs: 0,
                        text: 'I usually go to the cinema with my friend.',
                        words: [],
                    },
                ],
                question: 'What do you usually do at the weekend?',
                recordingExpiresAt: '2027-01-29T02:00:00Z',
                recordingUrl: `${origin}/media/library.wav`,
                seconds: 8,
                turn: 1,
                feedback: {
                    better: 'At the weekend I tend to go to the cinema with a couple of friends.',
                    corrections: [
                        {
                            quote: 'my friend',
                            replacement: 'my friends',
                            explanation: 'Có nhiều bạn thì thêm s.',
                        } as Schemas['GradingCorrection'],
                    ],
                    next: ['Nói thêm vì sao bạn thích.'],
                    reasons: [],
                },
            },
        ],
    };
}

const data = (value: unknown): Answer => ({ body: { data: value } });

/** Undefined for an address that has nothing to do with speaking. */
export function speakingRoutes(
    method: string,
    path: string,
    { body, query, note, wrong }: Request,
): Answer | undefined {
    switch (`${method} ${path}`) {
        case 'POST /pulse':
            return data({ announcement: null, features: ['SPEAKING_ROOM'] });
        case 'GET /billing/me':
            return data({
                endsAt: null,
                planCode: 'PRO',
                planName: 'Pro',
                startsAt: null,
                features: [
                    {
                        feature: 'AI_SPEAKING_LIVE',
                        status: 'AVAILABLE',
                        quota: 10,
                        used,
                        bonus: 0,
                        resetsAt: null,
                    },
                    essayUses(),
                ],
            } satisfies Schemas['MyPlanResponse']);
        case 'GET /tests':
            return query.get('skill') === 'SPEAKING'
                ? {
                      body: {
                          data: [summary],
                          meta: { page: 0, size: 100, total: 1 },
                      },
                  }
                : undefined;
        case `GET /tests/${testId}`:
            return data({
                ...summary,
                description: null,
                sections: [
                    {
                        durationSeconds: 300,
                        id: section,
                        partCode: 'SPEAKING_PART_1',
                        questionCount: 2,
                        skill: 'SPEAKING',
                        title: null,
                    },
                ],
            } satisfies Schemas['TestOverviewResponse']);
        case 'GET /speaking/examiners':
            return data({ examiners: [examiner], left: 0 });
        case 'GET /speaking/queue':
            return turn ? data(turn) : { body: {} };
        case 'GET /speaking/sessions':
            return {
                body: {
                    data: session
                        ? [
                              {
                                  ...session,
                                  parts: 1,
                                  grading: session.grading?.status ?? null,
                                  score: session.grading?.score ?? null,
                                  maxScore: 10,
                              },
                          ]
                        : [],
                    meta: { page: 0, size: 10, total: session ? 1 : 0 },
                },
            };
        case 'POST /speaking/sessions': {
            const wanted = body as Schemas['StartSpeakingRequest'];
            if (session) {
                wrong('a second session');
                return { status: 409, body: { error: 'SPEAKING_RUNNING' } };
            }
            if (wanted.testId !== testId) wrong('a test nobody chose');
            used++;
            note('session started');
            session = {
                answers: [],
                complete: true,
                createdAt: new Date().toISOString(),
                endReason: null,
                endedAt: null,
                examCode: 'VSTEP',
                examiner: wanted.examinerId ? examiner : null,
                grading: null,
                id: speakingId,
                maxSeconds: 300,
                measures: null,
                mode: wanted.mode,
                partCodes: ['SPEAKING_PART_1'],
                room: 'EXAM',
                seconds: null,
                status: 'CREATED',
                testId,
                testTitle: summary.title,
                voice: examiner.voice,
            };
            return data(session);
        }
    }
    if (!path.startsWith(`/speaking/sessions/${speakingId}`) || !session)
        return undefined;
    switch (
        `${method} ${path.slice(`/speaking/sessions/${speakingId}`.length)}`
    ) {
        case 'GET ':
            // The score takes a moment.
            if (session.status === 'ENDED' && ++asked > 2)
                session = graded(session);
            return data(session);
        case 'POST /queue':
            turn ??= {
                calledUntil: null,
                examId: null,
                headStartMinutes: 5,
                minutes: 5,
                missed: 0,
                passUsed: false,
                passesLeft: 0,
                place: 2,
                sessionId: speakingId,
                state: 'WAITING',
            };
            note('waits for the room');
            return data(turn);
    }
    return undefined;
}
