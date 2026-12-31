/** Tests, attempts and results of the one learner of the emulator run. All of it is made up here. */
import { crc32, deflateSync } from 'node:zlib';
import type { components } from '~/lib/api/schema';
import type { Answer, Request } from './routes';

type Schemas = components['schemas'];
type Paper = Schemas['TestPaper'];
type Section = Schemas['TestPaperSection'];
type Group = Schemas['TestPaperGroup'];
type Attempt = Schemas['AttemptResponse'];
type Saved = Schemas['SavedAnswer'];

const data = (value: unknown, status = 200): Answer => ({
    status,
    body: { data: value },
});
const fail = (status: number, code: string): Answer => ({
    status,
    body: { error: { code } },
});
let ids = 0;
const id = () => `7b0c1c5e-0000-4000-8070-${String(++ids).padStart(12, '0')}`;

const files = `http://localhost:${process.env.PORT ?? 4010}/files`;
const media = (
    kind: 'AUDIO' | 'IMAGE',
    name: string,
): Schemas['TestPaperMedia'] => ({
    id: id(),
    kind,
    mimeType: kind === 'AUDIO' ? 'audio/wav' : 'image/png',
    url: `${files}/${name}`,
});

/** A question, the right answers to it, and why. */
type Told = {
    text?: string;
    options?: string[];
    right: string[];
    why?: string;
    points?: number;
};
const keys = new Map<string, Told>();

function group(
    questionType: Group['questionType'],
    from: number,
    told: Told[],
    more: Partial<Group> = {},
): Group {
    let number = from;
    return {
        id: id(),
        questionType,
        instructions: null,
        text: null,
        options: [],
        media: [],
        ...more,
        questions: told.map((one) => {
            const question = {
                id: id(),
                number,
                points: one.points ?? 1,
                text: one.text ?? null,
                options: (one.options ?? []).map((text, i) => ({
                    key: 'ABCDEF'[i],
                    text,
                })),
                media: [],
            };
            number += question.points;
            keys.set(question.id, one);
            return question;
        }),
    };
}
const section = (
    partCode: string,
    title: string,
    groups: Group[],
    more: Partial<Section> = {},
): Section => ({
    id: id(),
    partCode,
    skill: partCode.split('_')[0] as 'READING',
    title,
    instructions: null,
    passage: null,
    durationSeconds: null,
    media: [],
    groups,
    ...more,
});
const paper = (
    examCode: Paper['examCode'],
    title: string,
    sections: Section[],
): Paper => ({
    id: id(),
    title,
    examCode,
    kind: 'SKILL',
    aiGenerated: false,
    description: null,
    durationSeconds: 3600,
    sections,
});

const ferry = `**A** For sixty years a small wooden ferry carried people across the river at Ben Tam. It left whenever ten passengers had come, and nobody ever asked for a timetable. Farmers took their baskets of guava to the morning market, and children crossed on their way to school.

**B** In 2014 a bridge was finished two kilometres upstream. Most drivers changed at once, because the bridge saved them half an hour. Mrs Sau, who had steered the ferry since she was nineteen, expected to stop within a month.

**C** She did not. Old people who walked still found the ferry closer than the bridge. Later, visitors from the city began to come at weekends. They did not want to save time; they wanted to sit on the wooden bench and *listen to the water*.

**D** Today the ferry makes only six trips a day. Mrs Sau has written the times on a board for the first time in her life. She says the board is the one thing she does not like about her work.`;

const garden = `Schools in three districts have started small gardens on their roofs. The plants grow in old boxes, and the pupils carry the water up themselves. In the first year most of the tomatoes died, since nobody had thought about the wind.

The teachers asked a retired gardener for help. He told them to put the boxes together and to plant beans along the edge. The beans took the wind, and behind them the tomatoes grew well.

What surprised the teachers most was not the harvest. Pupils who seldom spoke in class began to explain the garden to visitors, and some of them asked to stay after school.`;

const tests: Paper[] = [
    paper('VSTEP', 'Đề luyện số 1', [
        section(
            'READING_PASSAGE_1',
            'The Last Ferry at Ben Tam',
            [
                group('MCQ_SINGLE', 1, [
                    {
                        text: 'When did the ferry leave in the past?',
                        options: [
                            'At the same times every day',
                            'When enough people had come',
                            'When the market opened',
                            'After school',
                        ],
                        right: ['B'],
                        why: 'Đoạn A nói phà rời bến khi đủ **mười khách**, không theo giờ nào cả.',
                    },
                    {
                        text: 'Why did most drivers stop using the ferry?',
                        options: [
                            'It became too expensive.',
                            'Mrs Sau stopped working.',
                            'The bridge was faster.',
                            'The river was too low.',
                        ],
                        right: ['C'],
                        why: 'Cầu giúp họ tiết kiệm nửa giờ (đoạn B).',
                    },
                    {
                        text: 'What do visitors from the city like about the ferry?',
                        options: [
                            'Its low price',
                            'The quiet time on the water',
                            'The fruit that is sold there',
                            'Its new timetable',
                        ],
                        right: ['B'],
                    },
                    {
                        text: 'The word "board" in paragraph D is closest in meaning to',
                        options: ['sign', 'boat', 'group', 'seat'],
                        right: ['A'],
                    },
                ]),
            ],
            { passage: ferry },
        ),
        section(
            'READING_PASSAGE_2',
            'Gardens on the Roof',
            [
                group('MCQ_SINGLE', 5, [
                    {
                        text: 'What went wrong in the first year?',
                        options: [
                            'There was no water.',
                            'The wind killed the plants.',
                            'The boxes were too small.',
                            'The pupils lost interest.',
                        ],
                        right: ['B'],
                    },
                    {
                        text: 'What surprised the teachers most?',
                        options: [
                            'The size of the harvest',
                            'The price of the beans',
                            'The help of a gardener',
                            'The change in quiet pupils',
                        ],
                        right: ['D'],
                    },
                ]),
            ],
            { passage: garden },
        ),
        section(
            'LISTENING_PART_1',
            'Announcements at a station',
            [
                group('MCQ_SINGLE', 1, [
                    {
                        text: 'Which platform does the train to Hue leave from?',
                        options: ['One', 'Two', 'Three', 'Four'],
                        right: ['C'],
                    },
                    {
                        text: 'What should passengers with bicycles do?',
                        options: [
                            'Buy a second ticket',
                            'Wait for the next train',
                            'Use the last carriage',
                            'Ask at the office',
                        ],
                        right: ['C'],
                    },
                ]),
            ],
            { media: [media('AUDIO', 'station.wav')] },
        ),
        section('WRITING_TASK_1', 'A letter to a friend', [
            group(
                'WRITING_LETTER',
                1,
                [
                    {
                        text: 'Your friend Hoa wants to learn how to cook. Write a letter to her. In your letter:\n\n- say which dish she should start with\n- explain why it is easy\n- offer to cook it together',
                        right: [],
                    },
                ],
                {
                    instructions:
                        'You should spend about **20 minutes** on this task. Write at least **120 words**.',
                },
            ),
        ]),
    ]),
    paper('IELTS', 'Practice set A', [
        section(
            'READING_PASSAGE_1',
            'Every kind of question',
            [
                group(
                    'TRUE_FALSE_NOT_GIVEN',
                    1,
                    [
                        {
                            text: 'The ferry had a timetable from the beginning.',
                            right: ['FALSE'],
                        },
                        {
                            text: 'Mrs Sau learned to steer from her father.',
                            right: ['NOT_GIVEN'],
                        },
                    ],
                    {
                        instructions:
                            'Do the following statements agree with the information in the passage?',
                    },
                ),
                group(
                    'MATCHING_HEADINGS',
                    3,
                    [
                        { text: 'Paragraph B', right: ['ii'] },
                        { text: 'Paragraph C', right: ['iii'] },
                    ],
                    {
                        instructions: 'Choose the correct heading.',
                        options: [
                            { key: 'i', text: 'An accident on the river' },
                            { key: 'ii', text: 'A faster way across' },
                            { key: 'iii', text: 'New reasons to come' },
                            { key: 'iv', text: 'Plans for a second bridge' },
                        ],
                    },
                ),
                group('MULTI_RESPONSE', 5, [
                    {
                        text: 'Which **TWO** groups still used the ferry after 2014?',
                        options: [
                            'Drivers',
                            'Old people on foot',
                            'Soldiers',
                            'Weekend visitors',
                            'Builders',
                        ],
                        right: ['B', 'D'],
                        points: 2,
                    },
                ]),
                group(
                    'COMPLETION',
                    7,
                    [
                        {
                            text: 'Farmers took their guava to the ___ in the morning.',
                            right: ['market'],
                        },
                        {
                            text: 'Today there are ___ trips a day.',
                            right: ['six', '6'],
                        },
                    ],
                    {
                        instructions: 'Write **ONE WORD ONLY**.',
                        text: '| Year | What happened |\n| --- | --- |\n| 1954 | first trip |\n| 2014 | bridge opened |',
                    },
                ),
            ],
            { passage: ferry },
        ),
        section('WRITING_TASK_1', 'Trips on two rivers', [
            group(
                'WRITING_TASK1_ACADEMIC',
                1,
                [
                    {
                        text: 'The chart below shows how many trips two ferries made in four years. Summarise the information.',
                        right: [],
                    },
                ],
                { media: [media('IMAGE', 'chart.png')] },
            ),
        ]),
    ]),
];

const transcripts: Record<string, string> = {
    LISTENING_PART_1:
        'The train to Hue leaves from platform three. If you have a bicycle, please use the last carriage.',
};

type Open = {
    attempt: Attempt;
    paper: Paper;
    answers: Map<string, Saved>;
    graded: Map<string, number>;
};
const attempts: Open[] = [];
let used = 1;
const quota = 3;
/** The answers whose reply was lost. They have to come again. */
let lost: string | null = null;
let dropped = false;

const view = ({ attempt, paper, answers }: Open): Attempt => ({
    ...attempt,
    sections: paper.sections.map((section) => ({
        sectionId: section.id,
        skill: section.skill,
        partCode: section.partCode,
        answers: section.groups
            .flatMap(({ questions }) => questions)
            .flatMap(({ id }) => answers.get(id) ?? []),
    })),
});

const plain = (text: string) => text.trim().toLowerCase();

/** Marks one answer. Essays are not marked but graded, by Bu and only when asked. */
function mark(
    { answers, graded }: Open,
    type: Group['questionType'],
    question: Group['questions'][number],
): Schemas['AttemptResultQuestion'] {
    const told = keys.get(question.id)!;
    const { choices = [], text = null } = answers.get(question.id) ?? {};
    const base = {
        questionId: question.id,
        choices,
        text,
        answers: told.right,
        explanationVi: told.why ?? null,
        explanationEn: null,
        evidence: [],
        grading: null,
        gradingRefusal: null,
    };
    if (type.startsWith('WRITING')) {
        const asked = graded.get(question.id);
        return {
            ...base,
            correct: null,
            points: null,
            maxPoints: null,
            gradingRefusal: text?.trim() ? null : 'WRITING_EMPTY',
            grading: asked ? grading(asked, text!) : null,
        };
    }
    const points = choices.length
        ? choices.filter((key) => told.right.includes(key)).length
        : text && told.right.some((right) => plain(right) === plain(text))
          ? 1
          : 0;
    return {
        ...base,
        points,
        maxPoints: question.points,
        correct: points === question.points,
    };
}

function grading(asked: number, text: string): Schemas['GradingResponse'] {
    const done = Date.now() - asked > 4000;
    const quote = text.split(/\s+/).slice(0, 2).join(' ');
    return {
        status: done ? 'SUCCEEDED' : 'QUEUED',
        requestedAt: new Date(asked).toISOString(),
        completedAt: done ? new Date().toISOString() : null,
        maxScore: 10,
        score: done ? 6.5 : null,
        criteria: done
            ? (['TASK', 'ORGANISATION', 'VOCABULARY', 'GRAMMAR'] as const).map(
                  (code, i) => ({
                      code,
                      score: 6 + i / 4,
                      comment: 'Bạn trả lời đúng ý chính, còn thiếu ví dụ.',
                  }),
              )
            : [],
        feedback: done
            ? {
                  summary: 'Thư rõ ràng và thân thiện, nhưng còn ngắn.',
                  strengths: ['Mở đầu tự nhiên.'],
                  corrections: [
                      {
                          quote,
                          replacement: `${quote},`,
                          explanation: 'Sau lời chào cần dấu phẩy.',
                      },
                  ],
                  ignored: [],
                  upgrade: null,
                  phrases: [{ phrase: 'from scratch', meaning: 'từ đầu' }],
              }
            : null,
    };
}

function result(open: Open): Schemas['AttemptResultResponse'] {
    const { attempt, paper } = open;
    const sections = paper.sections.map((section) => ({
        sectionId: section.id,
        skill: section.skill,
        partCode: section.partCode,
        transcript: transcripts[section.partCode] ?? null,
        groups: section.groups.map((group) => ({
            groupId: group.id,
            transcript: null,
            questions: group.questions.map((question) =>
                mark(open, group.questionType, question),
            ),
        })),
    }));
    const score = (
        skill: Section['skill'],
        parts: typeof sections,
        sectionId: string | null,
    ): Schemas['ScoreResponse'] => {
        const all = parts
            .flatMap(({ groups }) => groups)
            .flatMap(({ questions }) => questions);
        const sum = (key: 'points' | 'maxPoints') =>
            all.reduce((sum, question) => sum + (question[key] ?? 0), 0);
        return {
            skill,
            sectionId,
            rawScore: sum('points'),
            maxScore: sum('maxPoints'),
            scaledScore: null,
            scale: null,
            estimate: true,
            scoringPolicy: 'run',
        };
    };
    const judged = sections.filter(({ skill }) => skill !== 'WRITING');
    const skills = [...new Set(judged.map(({ skill }) => skill))];
    const essay = sections
        .flatMap(({ groups }) => groups)
        .flatMap(({ questions }) => questions)
        .find(({ grading }) => grading?.status === 'SUCCEEDED')?.grading;
    return {
        attemptId: attempt.id,
        testId: attempt.testId,
        examCode: attempt.examCode,
        status: attempt.status,
        submittedAt: attempt.submittedAt!,
        previous: [],
        testRemoved: false,
        ungradedSkills: skills.length === 0 && !essay ? ['WRITING'] : [],
        sections,
        scores: [
            ...skills.map((skill) =>
                score(
                    skill,
                    judged.filter((section) => section.skill === skill),
                    null,
                ),
            ),
            ...judged.map((section) =>
                score(section.skill, [section], section.sectionId),
            ),
            ...(essay
                ? [
                      {
                          ...score('WRITING', [], null),
                          rawScore: essay.score!,
                          maxScore: essay.maxScore,
                      },
                  ]
                : []),
        ],
    };
}

function start(body: Schemas['StartAttemptRequest'], { wrong }: Request) {
    const test = tests.find(({ id }) => id === body.testId);
    const sections = test?.sections.filter(({ id }) =>
        body.sectionIds.includes(id),
    );
    if (!test || !sections?.length) {
        wrong('starts parts that are not in the test');
        return fail(400, 'INVALID_REQUEST');
    }
    const now = Date.now();
    const open: Open = {
        paper: { ...test, sections },
        answers: new Map(),
        graded: new Map(),
        attempt: {
            id: id(),
            testId: test.id,
            examCode: test.examCode,
            mode: 'PRACTICE',
            status: 'IN_PROGRESS',
            startedAt: new Date(now).toISOString(),
            submittedAt: null,
            deadlineAt: body.timeLimitSeconds
                ? new Date(now + body.timeLimitSeconds * 1000).toISOString()
                : null,
            sections: [],
        },
    };
    attempts.unshift(open);
    return data(view(open), 201);
}

function save(
    open: Open,
    { answers }: Schemas['SaveAnswersRequest'],
    { note, wrong }: Request,
): Answer {
    if (open.attempt.status !== 'IN_PROGRESS')
        return fail(409, 'ATTEMPT_CLOSED');
    if (!answers.length || answers.length > 100)
        wrong(`${answers.length} answers at once`);
    const known = new Set(
        open.paper.sections
            .flatMap(({ groups }) => groups)
            .flatMap(({ questions }) => questions)
            .map(({ id }) => id),
    );
    for (const { questionId, choices, text, markedForReview } of answers) {
        if (!known.has(questionId)) {
            wrong('an answer to a question of another attempt');
            return fail(400, 'INVALID_REQUEST');
        }
        open.answers.set(questionId, {
            questionId,
            choices: choices ?? [],
            text: text || null,
            markedForReview: !!markedForReview,
            answeredAt: new Date().toISOString(),
        });
    }
    note('test answer saved');
    const sent = JSON.stringify(answers);
    if (!dropped) {
        dropped = true;
        lost = sent;
        return { drop: true };
    }
    if (lost && answers.some((one) => lost!.includes(one.questionId))) {
        lost = null;
        note('test answer saved twice');
    }
    return data(view(open));
}

function submit(open: Open, { note, wrong }: Request) {
    const { attempt } = open;
    if (lost) wrong('handed in before the answer whose reply was lost');
    if (attempt.status === 'IN_PROGRESS') {
        note('test handed in');
        const written = open.paper.sections.some(
            ({ skill }) => skill === 'WRITING',
        );
        attempt.status = written ? 'SUBMITTED' : 'GRADED';
        attempt.submittedAt = new Date().toISOString();
    }
    return data(result(open));
}

function list(query: URLSearchParams): Answer {
    const states = query.getAll('status');
    const skill = query.get('skill');
    const found = attempts.filter(
        ({ attempt, paper }) =>
            states.includes(attempt.status) &&
            (!skill || paper.sections.some((one) => one.skill === skill)),
    );
    const [page, size] = [
        Number(query.get('page')),
        Number(query.get('size') ?? 20),
    ];
    return {
        body: {
            data: found
                .slice(page * size, (page + 1) * size)
                .map((open): Schemas['AttemptSummaryResponse'] => ({
                    id: open.attempt.id,
                    testId: open.attempt.testId,
                    testTitle: open.paper.title,
                    examCode: open.attempt.examCode,
                    mode: open.attempt.mode,
                    status: open.attempt.status,
                    startedAt: open.attempt.startedAt,
                    submittedAt: open.attempt.submittedAt,
                    deadlineAt: open.attempt.deadlineAt,
                    partCodes: open.paper.sections.map(
                        ({ partCode }) => partCode,
                    ),
                    scores: open.attempt.submittedAt ? result(open).scores : [],
                })),
            meta: { total: found.length, page, size },
        },
    };
}

const parts = (exam: string | null): Schemas['TestPartsResponse'][] =>
    tests
        .filter(({ examCode }) => examCode === exam)
        .map((test) => ({
            testId: test.id,
            title: test.title,
            coverUrl: null,
            parts: test.sections.map((section) => ({
                sectionId: section.id,
                skill: section.skill,
                partCode: section.partCode,
                title: section.title,
                topic: null,
                durationSeconds: section.durationSeconds,
                questionTypes: [
                    ...new Set(
                        section.groups.map(({ questionType }) => questionType),
                    ),
                ],
            })),
        }));

const taken = (): Schemas['AttemptPartResponse'][] =>
    attempts
        .filter(({ attempt }) => attempt.submittedAt)
        .flatMap((open) =>
            open.paper.sections.map(({ id, partCode }) => {
                const score = result(open).scores.find(
                    ({ sectionId }) => sectionId === id,
                );
                return {
                    testId: open.attempt.testId,
                    partCode,
                    rawScore: score?.rawScore ?? null,
                    maxScore: score?.maxScore ?? null,
                    submittedAt: open.attempt.submittedAt!,
                };
            }),
        );

/** What Spring would answer. Undefined for an address that is about something else. */
export function takeTests(
    method: string,
    path: string,
    request: Request,
): Answer | undefined {
    const { body, query, note } = request;
    switch (`${method} ${path}`) {
        case 'GET /tests/parts':
            return data(parts(query.get('examCode')));
        case 'GET /attempts/parts':
            return data(taken());
        case 'GET /attempts':
            return list(query);
        case 'POST /attempts':
            return start(body as Schemas['StartAttemptRequest'], request);
        case 'GET /billing/me':
            return data({
                planCode: 'FREE',
                planName: 'Free',
                startsAt: null,
                endsAt: null,
                features: [
                    {
                        feature: 'AI_WRITING_GRADING',
                        status: used < quota ? 'AVAILABLE' : 'EXHAUSTED',
                        quota,
                        used,
                        bonus: 0,
                        resetsAt: '2027-01-31T17:00:00Z',
                    },
                ],
            } satisfies Schemas['MyPlanResponse']);
    }
    const [, attemptId, action = ''] =
        path.match(/^\/attempts\/([^/]+)(?:\/(.+))?$/) ?? [];
    if (!attemptId) return;
    const open = attempts.find(({ attempt }) => attempt.id === attemptId);
    if (!open) return fail(404, 'NOT_FOUND');
    const essay = action.match(/^answers\/([^/]+)\/grading$/)?.[1];
    if (method === 'POST' && essay) {
        if (!open.graded.has(essay)) {
            used++;
            open.graded.set(essay, Date.now());
            note('essay graded');
        }
        return data(
            grading(
                open.graded.get(essay)!,
                open.answers.get(essay)?.text ?? '',
            ),
        );
    }
    switch (`${method} ${action}`) {
        case 'GET ':
            return data(view(open));
        case 'GET paper':
            return data({ attemptId, paper: open.paper });
        case 'PUT answers':
            return save(open, body as Schemas['SaveAnswersRequest'], request);
        case 'POST submit':
            return submit(open, request);
        case 'POST abandon':
            open.attempt.status = 'ABANDONED';
            return { status: 204 };
        case 'GET result':
            return open.attempt.submittedAt
                ? data(result(open))
                : fail(409, 'ATTEMPT_NOT_SUBMITTED');
    }
}

/** The files of a test, which come from a store that is not ours. */
export function file(
    name: string,
): { type: string; bytes: Buffer } | undefined {
    if (name === 'station.wav') return { type: 'audio/wav', bytes: melody() };
    if (name === 'chart.png') return { type: 'image/png', bytes: chart() };
}

/** Forty seconds of soft notes, so nobody's voice is in Git. */
function melody() {
    const rate = 8000;
    const samples = 40 * rate;
    const bytes = Buffer.alloc(44 + samples * 2);
    bytes.write('RIFF', 0);
    bytes.writeUInt32LE(36 + samples * 2, 4);
    bytes.write('WAVEfmt ', 8);
    bytes.writeUInt32LE(16, 16);
    bytes.writeUInt16LE(1, 20);
    bytes.writeUInt16LE(1, 22);
    bytes.writeUInt32LE(rate, 24);
    bytes.writeUInt32LE(rate * 2, 28);
    bytes.writeUInt16LE(2, 32);
    bytes.writeUInt16LE(16, 34);
    bytes.write('data', 36);
    bytes.writeUInt32LE(samples * 2, 40);
    for (let i = 0; i < samples; i++) {
        const tone = 262 * (1 + (Math.floor(i / rate) % 5) / 4);
        bytes.writeInt16LE(
            Math.round(5000 * Math.sin((2 * Math.PI * tone * i) / rate)),
            44 + i * 2,
        );
    }
    return bytes;
}

/** Eight bars in two colours. */
function chart() {
    const [width, height] = [480, 300];
    const heights = [220, 90, 180, 120, 140, 170, 60, 240];
    const rows = Buffer.alloc(height * (1 + width * 3), 255);
    for (let y = 0; y < height; y++) {
        const row = y * (1 + width * 3);
        rows[row] = 0;
        for (let x = 0; x < width; x++) {
            const bar = Math.floor(x / 60);
            if (x % 60 < 10 || x % 60 > 50 || height - y > heights[bar])
                continue;
            rows.set(
                bar % 2 ? [82, 131, 224] : [181, 86, 122],
                row + 1 + x * 3,
            );
        }
    }
    const chunk = (type: string, content: Buffer) => {
        const body = Buffer.concat([Buffer.from(type), content]);
        const out = Buffer.alloc(8 + body.length);
        out.writeUInt32BE(content.length, 0);
        body.copy(out, 4);
        out.writeUInt32BE(crc32(body), 4 + body.length);
        return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(width, 0);
    head.writeUInt32BE(height, 4);
    head.set([8, 2, 0, 0, 0], 8);
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', head),
        chunk('IDAT', deflateSync(rows)),
        chunk('IEND', Buffer.alloc(0)),
    ]);
}
