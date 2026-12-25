// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/analytics/api/analytics';
import { Progress } from '@/features/analytics/components/progress';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';
import { progress, skill } from './fixtures';

vi.mock('@/features/analytics/api/analytics');

const t = messages.analytics;
const screen = setup();
const get = vi.mocked(api.getProgress);
const goal = { targetExam: 'VSTEP', targetLevel: 'B2' };
const open = (profile: object = goal) =>
    screen.render(<Progress />, { profile });
const ready = (changes: object) => ({
    readiness: {
        status: 'READY' as const,
        score: 6,
        moreTests: 0,
        sureRatio: null,
        ...changes,
    },
});

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({
        now: new Date('2026-12-25T03:00:00Z'),
        shouldAdvanceTime: true,
    });
    get.mockResolvedValue(progress([skill()]));
});

afterEach(() => void vi.useRealTimers());

it('asks for the exam and the level of the goal', async () => {
    await open();
    expect(get).toHaveBeenCalledWith({ exam: 'VSTEP', target: 'B2' });
    expect(text()).toContain('Mục tiêu VSTEP B2');
});

it('shows the last score, the weakest part and where to practise', async () => {
    await open();
    expect(text()).toContain('5.5');
    expect(text()).toContain('65%');
    expect(text()).toContain('Phần 2, đúng 9/24 câu');
    expect(button('Luyện Nghe')!.getAttribute('href')).toBe(
        '/practice?exam=VSTEP&skill=LISTENING',
    );
    const rows = [...document.querySelectorAll('tbody tr')].map((row) =>
        [...row.children].map((cell) => cell.textContent),
    );
    expect(rows).toEqual([
        ['01/10', '4.5', t.progress.unknown],
        ['20/12', '5.5', '65%'],
    ]);
});

it('keeps the last four weeks when asked', async () => {
    await open();
    await click(t.progress.month);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(1);
    get.mockResolvedValue(progress([skill({ points: [skill().points[0]] })]));
    await screen.render(<Progress key="2" />, { profile: goal });
    await click(t.progress.month);
    expect(text()).toContain('4 tuần qua bạn chưa có bài Nghe nào');
});

it('says what each skill still needs, and nothing about the whole exam', async () => {
    get.mockResolvedValue(
        progress([
            skill(ready({ status: 'NEED_TESTS', moreTests: 2 })),
            skill({
                ...ready({ status: 'NEED_SURE', sureRatio: 0.7996 }),
                skill: 'READING',
            }),
        ]),
    );
    await open();
    expect(text()).toContain('Cần thêm 2 bài đủ kỹ năng đạt từ 6.0');
    // Rounded up it would read 80%, which is what it needs.
    expect(text()).toContain('mới chắc 79%, cần 80%');
    expect(text()).toContain(`Viết${t.goal.noScore}`);
    expect(text()).toContain(t.goal.noExam);
    expect(text()).not.toContain('Đạt:');
});

it.each([
    ['MISSING', 6, 0, 'Cần thêm 6 câu ở Phần 2 để biết'],
    ['MISSING', 0, 1, 'Cần thêm 1 bài có Phần 2 để biết'],
    ['NONE', 0, 0, t.weak.none],
] as const)(
    'explains %s',
    async (status, moreQuestions, moreAttempts, said) => {
        const weak = { ...skill().weak!, status, moreQuestions, moreAttempts };
        get.mockResolvedValue(progress([skill({ weak })]));
        await open();
        expect(text()).toContain(said);
    },
);

it('does not blame the learner for writing that nobody graded', async () => {
    get.mockResolvedValue(
        progress([skill({ skill: 'WRITING', points: [], weak: null })]),
    );
    await open();
    expect(text()).toContain(t.progress.noWriting);
});

it('invites to a goal, and to a first test', async () => {
    await open({});
    expect(get).toHaveBeenCalledWith({ exam: 'VSTEP', target: undefined });
    expect(button(t.goal.set)!.getAttribute('href')).toBe('/account');
    get.mockResolvedValue(progress([], { exams: [] }));
    await screen.render(<Progress key="2" />, { profile: goal });
    expect(button(t.progress.emptyStart)!.getAttribute('href')).toBe(
        '/practice?exam=VSTEP',
    );
    expect(button(t.progress.month)).toBeUndefined();
});

it('shows the exam that was taken when there is no goal', async () => {
    get.mockImplementation(async ({ exam }) =>
        progress(exam === 'IELTS' ? [skill()] : [], {
            exam,
            exams: ['IELTS'],
        }),
    );
    await open({});
    // Two requests, one after the other.
    await vi.waitFor(async () => {
        await settle();
        expect(text()).toContain('/9 ước tính');
    });
});

it('changes the exam, without a goal that is not for it', async () => {
    get.mockImplementation(async ({ exam }) =>
        progress([skill()], { exam, exams: ['IELTS', 'VSTEP'] }),
    );
    await open();
    await click('IELTS');
    expect(get).toHaveBeenLastCalledWith({ exam: 'IELTS', target: undefined });
    expect(text()).not.toContain('Mục tiêu VSTEP');
});

it('says why it cannot be shown', async () => {
    get.mockRejectedValue(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await open();
    expect(text()).toContain(messages.errors.SERVICE_UNAVAILABLE);
});

it('shows where a learner starts until there is a score', async () => {
    const start = {
        exam: 'IELTS' as const,
        score: 6,
        source: 'REPORTED' as const,
        takenOn: '2026-06-01',
    };
    get.mockResolvedValue(
        progress([
            skill({ points: [], weak: null, start }),
            skill({ skill: 'SPEAKING', points: [], weak: null, start }),
        ]),
    );
    await open();
    expect(text()).toContain('IELTS 6.0');
    expect(text()).toContain('ước tính từ kỳ thi ngày 01/06');
    expect(text()).toContain('Không quy đổi sang VSTEP');
    expect(button('Đổi điểm xuất phát')!.getAttribute('href')).toBe(
        '/placement',
    );
    expect(button('Luyện Nghe')).toBeTruthy();
    expect(button('Luyện Nói')).toBeUndefined();
});

it('keeps the start beside the scores that came after it', async () => {
    get.mockResolvedValue(
        progress([
            skill({
                weak: null,
                start: {
                    exam: 'VSTEP',
                    score: 4,
                    source: 'PLACEMENT',
                    takenOn: '2026-09-01',
                },
            }),
        ]),
    );
    await open();
    expect(text()).toContain(
        'Xuất phátVSTEP 4.0, ước tính từ bài kiểm tra nhanh ngày 01/09',
    );
    expect(button('điểm xuất phát')).toBeUndefined();
});
