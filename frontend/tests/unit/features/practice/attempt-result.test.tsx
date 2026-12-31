// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { AttemptResult } from '@/features/practice/components/attempt-result';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, text } from '../../render';
import {
    attempt,
    group,
    paper,
    question,
    result,
    score,
    section,
    ungraded,
} from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.practice.result;
const screen = setup();
const open = () => screen.render(<AttemptResult id="a-1" />);
const main = () => document.querySelector('[data-slot=scores]')!.textContent;

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.getResult).mockResolvedValue(result());
    vi.mocked(api.getPaper).mockResolvedValue(paper());
    vi.mocked(api.getAttempt).mockResolvedValue(
        attempt({ status: 'GRADED', deadlineAt: '2026-12-24T01:40:00Z' }),
    );
});

it('says what was right, wrong and left out for each skill', async () => {
    await open();
    expect(document.querySelector('h1')!.textContent).toBe('Chuyến tàu sớm');
    expect(main()).toContain('Nghe: đúng 1 trên 2 câu');
    expect(main()).toContain('1 câu sai');
    expect(main()).toContain('Đọc: đúng 1 trên 2 câu');
    expect(main()).toContain('1 câu bỏ trống');
    expect(main()).not.toContain('0 câu');
});

it('calls a scaled score an estimate, and shows none without one', async () => {
    await open();
    expect(main()).not.toContain('ước tính');
    vi.mocked(api.getResult).mockResolvedValue(
        result({
            scores: [score({ scaledScore: 7, scale: 'VSTEP_10' })],
        }),
    );
    await screen.render(<AttemptResult key="2" id="a-1" />);
    expect(main()).toContain('7.0/10');
    expect(main()).toContain('điểm Đọc ước tính');
    expect(text()).toContain(t.estimated);
    expect(text()).not.toMatch(/\b(B1|B2|C1)\b/);
});

it('gives writing no marks while nothing can grade it', async () => {
    const letter = paper({
        sections: [
            section('WRITING_TASK_1', [
                group('WRITING_LETTER', [question(1, { id: 'w-1' })]),
            ]),
        ],
    });
    vi.mocked(api.getPaper).mockResolvedValue(letter);
    vi.mocked(api.getResult).mockResolvedValue(
        result(
            { status: 'SUBMITTED', scores: [] },
            {
                'w-1': { ...ungraded, gradingRefusal: 'GRADING_UNAVAILABLE' },
            },
            letter,
        ),
    );
    await open();
    expect(text()).toContain('chưa chấm điểm');
    expect(text()).toContain('2 từ');
    expect(text()).not.toMatch(/0\/|đúng 0|0 điểm/);
    expect(button('Chấm')).toBeUndefined();
    expect(button(t.read)!.getAttribute('href')).toBe(
        '/attempts/a-1/review?part=WRITING_TASK_1#q-w-1',
    );
});

it('leads every number to its question', async () => {
    await open();
    const link = button('Câu 2, sai')!;
    expect(link.getAttribute('href')).toBe(
        '/attempts/a-1/review?part=LISTENING_PART_1#q-l-2',
    );
    expect(button('Câu 1, chưa trả lời')).toBeTruthy();
});

it('offers what was not right first, else the whole paper', async () => {
    await open();
    expect(button('Xem lại 2 câu chưa đúng')!.getAttribute('href')).toBe(
        '/attempts/a-1/review?show=missed',
    );
    vi.mocked(api.getResult).mockResolvedValue(
        result(
            { scores: [score({ rawScore: 2, maxScore: 2 })] },
            { 'w-1': ungraded },
        ),
    );
    await screen.render(<AttemptResult key="2" id="a-1" />);
    expect(button(t.review)!.getAttribute('href')).toBe('/attempts/a-1/review');
    expect(main()).toContain(t.allRight);
});

it('starts the same parts again with the same time', async () => {
    vi.mocked(api.startAttempt).mockResolvedValue(attempt({ id: 'a-2' }));
    await open();
    await click(t.again);
    expect(vi.mocked(api.startAttempt).mock.calls[0][0]).toEqual({
        testId: 't-1',
        sectionIds: paper().sections.map(({ id }) => id),
        timeLimitSeconds: 2400,
    });
    expect(router.push).toHaveBeenCalledWith('/attempts/a-2');
});

it('says why the test cannot be taken again', async () => {
    vi.mocked(api.startAttempt).mockRejectedValue(
        new ApiError(409, 'TEST_NOT_OPEN'),
    );
    await open();
    await click(t.again);
    expect(document.querySelector('[role=alert]')!.textContent).toBe(
        messages.errors.TEST_NOT_OPEN,
    );
});

it('goes back to an attempt that is still open', async () => {
    vi.mocked(api.getResult).mockRejectedValue(
        new ApiError(409, 'ATTEMPT_NOT_SUBMITTED'),
    );
    await open();
    expect(router.replace).toHaveBeenCalledWith('/attempts/a-1');
    expect(document.querySelector('[role=alert]')).toBeNull();
});

it('shows a placement test without offering it again', async () => {
    await open();
    expect(button(t.again)).toBeTruthy();
    vi.mocked(api.getAttempt).mockResolvedValue(
        attempt({ status: 'GRADED', mode: 'PLACEMENT' }),
    );
    vi.mocked(api.getResult).mockResolvedValue(
        result({ scores: [score({ scaledScore: 6, scale: 'VSTEP_10' })] }),
    );
    await screen.render(<AttemptResult key="2" id="a-2" />);
    expect(main()).toContain('6.0/10');
    expect(text()).toContain(t.estimated);
    expect(button(t.again)).toBeUndefined();
});

it('says when AI wrote the test', async () => {
    const label = messages.content.source.AI_GENERATED;
    await open();
    expect(text()).not.toContain(label);
    vi.mocked(api.getPaper).mockResolvedValue(paper({ aiGenerated: true }));
    await screen.render(<AttemptResult key="2" id="a-1" />);
    expect(text()).toContain(label);
});

it('keeps the scores and the answers when the test is gone', async () => {
    vi.mocked(api.getPaper).mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    vi.mocked(api.getResult).mockResolvedValue({
        ...result({ scores: [score({ scaledScore: 7, scale: 'VSTEP_10' })] }),
        testRemoved: true,
        sections: [
            {
                sectionId: 's-1',
                skill: 'READING',
                partCode: 'READING_PART_1',
                transcript: null,
                groups: [
                    {
                        groupId: 's-1',
                        transcript: null,
                        questions: [
                            {
                                ...ungraded,
                                questionId: 'q-1',
                                choices: ['B'],
                                text: null,
                                correct: true,
                                points: 1,
                                maxPoints: null,
                            },
                            {
                                ...ungraded,
                                questionId: 'q-2',
                                choices: [],
                                text: 'platform',
                                correct: false,
                                points: 0,
                                maxPoints: null,
                            },
                        ],
                    },
                ],
            },
        ],
    } as never);
    await open();
    expect(document.querySelector('h1')!.textContent).toBe(
        messages.practice.removed.title,
    );
    expect(main()).toContain('7.0/10');
    expect(text()).toContain('B');
    expect(text()).toContain('platform');
    expect(button(t.again)).toBeUndefined();
    expect(button(t.report)).toBeUndefined();
});

it('compares with the last time at the same part, also when it was better', async () => {
    const of = paper();
    const { id } = of.sections[1];
    const scores = (rawScore: number) => [
        score({ rawScore, maxScore: 2 }),
        score({ rawScore, maxScore: 2, sectionId: id }),
    ];
    vi.mocked(api.getResult).mockResolvedValue(
        result({
            scores: scores(1),
            previous: [
                {
                    sectionId: id,
                    rawScore: 2,
                    submittedAt: '2026-12-01T01:00:00Z',
                },
            ],
        }),
    );
    await open();
    expect(text()).toContain('Lần trước 2/2 · Lần này 1/2');
    vi.mocked(api.getResult).mockResolvedValue(result({ scores: scores(1) }));
    await screen.render(<AttemptResult key="2" id="a-1" />);
    expect(text()).not.toContain('Lần trước');
});

it('puts the words right below the parts', async () => {
    await screen.render(
        <AttemptResult id="a-1" words={(title) => <p>Từ của {title}</p>} />,
    );
    expect(text()).toContain('Từ của Chuyến tàu sớm');
});
