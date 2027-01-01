// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as attempts from '@/features/practice/api/attempts';
import * as api from '@/features/practice/api/mock-exams';
import { AttemptHistory } from '@/features/practice/components/attempt-history';
import { AttemptResult } from '@/features/practice/components/attempt-result';
import { Lobby } from '@/features/practice/components/mock-exam/lobby';
import { MockExams } from '@/features/practice/components/mock-exam/mock-exams';
import { MockExamResult } from '@/features/practice/components/mock-exam/result';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, text } from '../../render';
import { exam, examResult, speaking } from './exam-fixtures';
import { attempt, paper, result, score, summary } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/practice/api/mock-exams');
vi.mock('@/lib/billing/use-my-plan', async (original) => ({
    ...(await original()),
    useFeatureUses: () => ({ loading: false, uses: undefined }),
}));

const t = messages.mockExam;
const screen = setup();
const lobby = (changes: Partial<api.MockExamLobby> = {}) => ({
    testId: 't-1',
    testTitle: 'Chuyến tàu sớm',
    examCode: 'VSTEP' as const,
    breakSeconds: 60,
    speakingWindowSeconds: 86_400,
    takenBefore: false,
    speaking: 'AVAILABLE' as const,
    papers: (
        [
            ['LISTENING', 2400, 3, 35],
            ['READING', 3600, 4, 40],
            ['WRITING', 3600, 2, 2],
            ['SPEAKING', 720, 3, 8],
        ] as const
    ).map(([skill, seconds, parts, questions]) => ({
        skill,
        seconds,
        parts,
        questions,
    })),
    ...changes,
});
const start = () =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent === t.lobby.start,
    )!;

beforeEach(() => {
    vi.resetAllMocks();
    router.replace.mockImplementation(() => {});
    router.push.mockImplementation(() => {});
    vi.mocked(attempts.serverNow).mockImplementation(() => Date.now());
    vi.mocked(api.getRunningExam).mockResolvedValue(null);
    vi.mocked(attempts.listAttempts).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    vi.mocked(api.getLobby).mockResolvedValue(lobby());
    vi.mocked(api.getExamResult).mockResolvedValue(examResult());
    vi.mocked(attempts.getResult).mockResolvedValue(result());
    vi.mocked(attempts.getPaper).mockResolvedValue(paper());
});

/** What the backend says about a test with such a title. */
const bookOf = (title: string) => {
    const [book, test] = title.split(' – Test ');
    return { examCode: 'IELTS', book, bookTest: Number(test) };
};

it('offers only tests with all four skills', async () => {
    vi.mocked(attempts.listTests).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    await screen.render(<MockExams />);
    expect(attempts.listTests).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'FULL' }),
    );
    expect(text()).toContain(t.empty);
});

it('suggests the next test of the book being worked on, and shows what was taken', async () => {
    const test = (id: string, title: string) => ({
        id,
        title,
        ...bookOf(title),
        skills: ['LISTENING', 'READING'],
        durationSeconds: 6000,
        coverUrl: null,
    });
    vi.mocked(attempts.listTests).mockResolvedValue({
        data: [
            test('t-9', 'Cambridge IELTS 18 – Test 1'),
            test('t-1', 'Cambridge IELTS 15 – Test 1'),
            test('t-2', 'Cambridge IELTS 15 – Test 2'),
        ] as attempts.TestSummary[],
        meta: { total: 3 },
    });
    vi.mocked(attempts.listAttempts).mockResolvedValue({
        data: [summary({ testId: 't-1', mode: 'MOCK_EXAM', status: 'GRADED' })],
        meta: { total: 1 },
    });
    await screen.render(<MockExams />);
    expect(attempts.listAttempts).toHaveBeenCalledWith(
        expect.objectContaining({ mode: 'MOCK_EXAM' }),
    );
    expect(button(t.start)!.getAttribute('href')).toBe('/mock-exams/tests/t-2');
    expect(text()).toContain('Bạn đã thi 1/2 đề của cuốn này');
    expect(text()).toContain(t.state.done);
    expect(
        document.querySelector('a[href="/mock-exams?series=Cambridge+IELTS"]'),
    ).toBeTruthy();
    expect(text()).toContain('3 đề');
});

it('shows a series book by book, or the one book that was picked', async () => {
    vi.mocked(attempts.listTests).mockResolvedValue({
        data: ['18 – Test 1', '15 – Test 1'].map((rest, i) => ({
            id: `t-${i}`,
            title: `Cambridge IELTS ${rest}`,
            ...bookOf(`Cambridge IELTS ${rest}`),
            skills: ['LISTENING'],
            durationSeconds: 6000,
            coverUrl: null,
        })) as attempts.TestSummary[],
        meta: { total: 2 },
    });
    const cards = () =>
        [...document.querySelectorAll('li a')].map((a) =>
            a.getAttribute('href'),
        );
    history.replaceState(null, '', '/mock-exams?series=Cambridge+IELTS');
    await screen.render(<MockExams />);
    // A grid under the series name, no rows.
    expect(document.querySelector('h1')!.textContent).toBe('Cambridge IELTS');
    expect(document.querySelector('h2')).toBeNull();
    expect(
        document.querySelector(`[aria-label="${t.bookLabel}"]`),
    ).toBeTruthy();
    expect(cards()).toEqual(['/mock-exams/tests/t-0', '/mock-exams/tests/t-1']);
    history.replaceState(
        null,
        '',
        '/mock-exams?series=Cambridge+IELTS&book=Cambridge+IELTS+15',
    );
    await screen.render(<MockExams />);
    expect(cards()).toEqual(['/mock-exams/tests/t-1']);
    history.replaceState(null, '', '/');
});

it('tells the parts, their times and the rules before the start', async () => {
    await screen.render(<Lobby testId="t-1" />);
    for (const words of ['3 phần · 35 câu', '40 phút', '12 phút'])
        expect(text()).toContain(words);
    expect(text()).toContain(t.lobby.rules.audio);
    expect(text()).toContain('Bạn có 24 giờ');
    expect(api.startExam).not.toHaveBeenCalled();
    vi.mocked(api.startExam).mockResolvedValue(exam());
    await click(start());
    expect(router.push).toHaveBeenCalledWith('/mock-exams/e-1');
});

it('leads back into the exam that is running instead of starting another', async () => {
    vi.mocked(api.getRunningExam).mockResolvedValue(exam({ id: 'e-9' }));
    await screen.render(<Lobby testId="t-1" />);
    expect(button(t.running.goBack)?.getAttribute('href')).toBe(
        '/mock-exams/e-9',
    );
    expect(start().disabled).toBe(true);
});

it('says in the lobby what is known about the learner', async () => {
    vi.mocked(api.getLobby).mockResolvedValue(
        lobby({ takenBefore: true, speaking: 'EXHAUSTED' }),
    );
    await screen.render(<Lobby testId="t-1" />);
    expect(text()).toContain(t.takenBefore.title);
    expect(text()).toContain(t.speaking.access.EXHAUSTED.title);
    // The three other parts can still be taken.
    expect(start().disabled).toBe(false);
});

it('gives up a running exam through its own route', async () => {
    vi.mocked(api.getRunningExam).mockResolvedValue(exam());
    vi.mocked(api.abandonExam).mockResolvedValue(exam());
    await screen.render(<Lobby testId="t-1" />);
    await click(messages.practice.abandon.open);
    await click(messages.practice.abandon.confirm);
    expect(api.abandonExam).toHaveBeenCalledWith('e-1');
    expect(attempts.abandonAttempt).not.toHaveBeenCalled();
});

it('shows the overall score and level, as an estimate', async () => {
    await screen.render(<MockExamResult id="e-1" />);
    const overall = document.querySelector('[data-slot=overall]')!.textContent;
    expect(overall).toContain('7.0/10');
    expect(overall).toContain('Bậc 4 (B2)');
    expect(overall).toContain('ước tính');
});

it('has no levels for IELTS', async () => {
    vi.mocked(api.getExamResult).mockResolvedValue(
        examResult({
            examCode: 'IELTS',
            overall: { score: 6.5, scale: 'IELTS_BAND_9', level: null },
        }),
    );
    await screen.render(<MockExamResult id="e-1" />);
    const overall = document.querySelector('[data-slot=overall]')!.textContent;
    expect(overall).toContain('Band 6.5');
    expect(overall).not.toContain('Bậc');
});

it.each([
    ['SKIPPED', 'Không thi: bạn đã bỏ phần Nói'],
    ['EXPIRED', 'Không thi: đã hết hạn vào phòng nói'],
    ['GRADING_FAILED', 'Đã nói nhưng chưa chấm được'],
] as const)(
    'has no overall score without speaking, and says why: %s',
    async (state, words) => {
        vi.mocked(api.getExamResult).mockResolvedValue(
            examResult({
                overall: null,
                missing: ['SPEAKING'],
                scores: examResult().scores.slice(0, 3),
                speaking: speaking({ state, sessionId: 's-1' }),
            }),
        );
        await screen.render(<MockExamResult id="e-1" />);
        expect(text()).toContain('Còn thiếu: Nói.');
        expect(text()).toContain(words);
        expect(text()).not.toContain('Bậc 4');
    },
);

it('leads from the result to a speaking part that is still open', async () => {
    vi.mocked(api.getExamResult).mockResolvedValue(
        examResult({
            overall: null,
            missing: ['SPEAKING'],
            scores: [],
            speaking: speaking(),
        }),
    );
    await screen.render(<MockExamResult id="e-1" />);
    expect(button(t.result.door.open)?.getAttribute('href')).toBe(
        '/mock-exams/e-1',
    );
});

it('goes back to an exam that is not handed in', async () => {
    vi.mocked(api.getExamResult).mockRejectedValue(
        new ApiError(409, 'EXAM_NOT_SUBMITTED'),
    );
    await screen.render(<MockExamResult id="e-1" />);
    expect(router.replace).toHaveBeenCalledWith('/mock-exams/e-1');
    expect(attempts.getResult).not.toHaveBeenCalled();
});

it('sends the ordinary result page of a mock exam to its own', async () => {
    vi.mocked(attempts.getAttempt).mockResolvedValue(
        attempt({ mode: 'MOCK_EXAM', status: 'GRADED' }),
    );
    await screen.render(<AttemptResult id="a-1" />);
    expect(router.replace).toHaveBeenCalledWith('/mock-exams/a-1/result');
});

it('leads from the history to the pages of a mock exam', async () => {
    vi.mocked(attempts.listAttempts).mockResolvedValue({
        data: [
            summary({ id: 'e-1', mode: 'MOCK_EXAM' }),
            summary({
                id: 'e-2',
                mode: 'MOCK_EXAM',
                status: 'GRADED',
                scores: [
                    score({
                        skill: 'SPEAKING',
                        scaledScore: 6,
                        scale: 'VSTEP_10',
                    }),
                ],
            }),
        ],
        meta: { total: 2 },
    });
    await screen.render(<AttemptHistory />);
    expect(text()).toContain('Thi thử · VSTEP');
    const links = [...document.querySelectorAll('li a')].map((a) =>
        a.getAttribute('href'),
    );
    expect(links).toEqual(['/mock-exams/e-1', '/mock-exams/e-2/result']);
    // A grade is no number of right answers.
    expect(text()).not.toContain('7/10 câu');
});
