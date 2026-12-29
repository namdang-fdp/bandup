// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as attempts from '@/features/practice/api/attempts';
import * as api from '@/features/practice/api/mock-exams';
import { MockExam } from '@/features/practice/components/mock-exam/exam';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text } from '../../render';
import { exam, inSeconds, papers, speaking, submitted } from './exam-fixtures';
import { saved } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/practice/api/mock-exams');
const { toast } = vi.hoisted(() => ({
    toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const t = messages.mockExam;
const screen = setup();
const get = vi.mocked(api.getExam);
const save = vi.mocked(api.saveExamAnswers);
const finish = vi.mocked(api.finishSkill);
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const choices = { examinerId: 'x-1', voice: null, room: 'EXAM' as const };
const open = async () => {
    await screen.render(
        <MockExam id="e-1" speaking={{ choices, check: <i>micro</i> }} />,
        { id: 'u-1' },
    );
    // The paper is asked for once the exam is there.
    await wait(20);
};
const radio = (question: string, n: number) =>
    document.querySelectorAll<HTMLElement>(`#q-${question} [role=radio]`)[n];
const dialog = () => document.querySelector<HTMLElement>('[role=alertdialog]');
const onBreak = (changes: Partial<api.MockExam> = {}) =>
    exam({
        stage: 'BREAK',
        skill: 'WRITING',
        startsAt: inSeconds(60),
        deadlineAt: inSeconds(3660),
        ...changes,
    });

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.resetAllMocks();
    localStorage.clear();
    router.replace.mockImplementation(() => {});
    router.push.mockImplementation(() => {});
    vi.mocked(attempts.serverNow).mockImplementation(() => Date.now());
    get.mockImplementation(async () => exam());
    vi.mocked(api.getExamPaper).mockResolvedValue({
        examId: 'e-1',
        paper: papers.READING,
        recordings: [],
    });
    save.mockImplementation(async () => exam());
    finish.mockImplementation(async () => onBreak());
});
afterEach(() => {
    // Neither the answers nor the ordinary pages of an attempt are asked for during an exam.
    expect(attempts.getResult).not.toHaveBeenCalled();
    expect(attempts.getPaper).not.toHaveBeenCalled();
    expect(attempts.saveAnswers).not.toHaveBeenCalled();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('shows the open skill with its clock, and only what the real exam has', async () => {
    await open();
    expect(text()).toContain('Phần Đọc');
    expect(document.querySelector('[role=timer]')?.textContent).toMatch(
        /^(30:00|29:5\d)$/,
    );
    // No report, no way out of the page, no other skill.
    expect(document.querySelectorAll('a')).toHaveLength(0);
    expect(document.querySelector('#q-l-1')).toBeNull();
    expect(document.documentElement.dataset.still).toBe('');
});

it('saves by itself a moment after the last change', async () => {
    await open();
    await click(radio('r-1', 1));
    await wait(1_000);
    expect(save).toHaveBeenCalledWith('e-1', [
        { questionId: 'r-1', choices: ['B'], text: '', markedForReview: false },
    ]);
});

it('hands a skill in with what was not saved yet, after asking', async () => {
    await open();
    await click(radio('r-1', 1));
    await click('Nộp phần Đọc');
    expect(dialog()?.textContent).toContain(
        'Nộp rồi thì không quay lại phần Đọc được nữa.',
    );
    await click(
        [...dialog()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Nộp phần Đọc',
        )!,
    );
    expect(finish).toHaveBeenCalledWith('e-1', 'READING', [
        { questionId: 'r-1', choices: ['B'], text: '', markedForReview: false },
    ]);
    expect(text()).toContain('Đã nộp phần Đọc');
    // Nothing of a closed part is ever sent again.
    expect(localStorage).toHaveLength(0);
});

it('has the reading tools of the real exam, and hands in without them', async () => {
    vi.mocked(attempts.saveMarks).mockRejectedValue(
        new ApiError(500, 'UNKNOWN'),
    );
    await open();
    expect(button(messages.practice.reader.scratch)).toBeDefined();
    await click('Gạch phương án B');
    const letters = document.querySelector('[data-at]')!.firstChild!;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    await act(async () => {
        document.getSelection()!.setBaseAndExtent(letters, 0, letters, 6);
        document.dispatchEvent(new Event('selectionchange'));
    });
    await wait(200);
    expect(button(messages.practice.reader.color.PINK)).toBeDefined();
    // The exam room keeps no vocabulary.
    expect(button(messages.practice.reader.keepWord)).toBeUndefined();
    await click('Nộp phần Đọc');
    await click(
        [...dialog()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Nộp phần Đọc',
        )!,
    );
    expect(attempts.saveMarks).toHaveBeenCalled();
    expect(finish).toHaveBeenCalledOnce();
    expect(localStorage).toHaveLength(0);
});

it('never opens the search of the browser', async () => {
    await open();
    for (const init of [
        { key: 'f', ctrlKey: true },
        { key: 'f', metaKey: true },
        { key: 'F3' },
        { key: 'g', ctrlKey: true },
    ]) {
        const event = new KeyboardEvent('keydown', {
            ...init,
            bubbles: true,
            cancelable: true,
        });
        await act(async () => document.body.dispatchEvent(event));
        expect(event.defaultPrevented).toBe(true);
    }
    expect(toast.error).toHaveBeenCalledTimes(4);
    expect(toast.error).toHaveBeenLastCalledWith(
        'Thi thử không dùng tìm kiếm',
        expect.any(String),
    );
});

it('locks the skill when the time is up and hands it in by itself', async () => {
    get.mockImplementation(async () => exam({ deadlineAt: inSeconds(3) }));
    await open();
    await click(radio('r-1', 1));
    save.mockImplementation(() => new Promise(() => {}));
    await wait(4_000);
    expect(finish).toHaveBeenCalledOnce();
    expect(finish.mock.calls[0][2]).toHaveLength(1);
    expect(document.querySelector('#q-r-1')).toBeNull();
    expect(text()).toContain('Đã nộp phần Đọc');
});

it('tries again while offline, and tells what came too late', async () => {
    const deadlineAt = inSeconds(2);
    get.mockImplementation(async () => exam({ deadlineAt }));
    save.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    finish.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    await click(radio('r-1', 1));
    await wait(3_000);
    expect(text()).toContain('Mất mạng khi còn 1 câu chưa gửi');
    await wait(8_000);
    expect(finish.mock.calls.length).toBeGreaterThan(2);
    finish.mockImplementation(async () => onBreak());
    await wait(2_000);
    expect(text()).toContain('1 câu gửi không kịp');
});

it('leaves the skill when another tab handed it in', async () => {
    await open();
    save.mockRejectedValue(new ApiError(409, 'EXAM_ON_BREAK'));
    get.mockImplementation(async () => onBreak());
    await click(radio('r-1', 1));
    await wait(1_000);
    await settle();
    expect(text()).toContain('Đã nộp phần Đọc');
});

it('does not open a closed skill again when an older answer arrives late', async () => {
    let arrive: (late: api.MockExam) => void = () => {};
    save.mockImplementation(() => new Promise((done) => (arrive = done)));
    await open();
    const before = exam();
    await click(radio('r-1', 1));
    await wait(1_000);
    await click('Nộp phần Đọc');
    await click(
        [...dialog()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Nộp phần Đọc',
        )!,
    );
    await act(async () => arrive(before));
    await settle();
    expect(text()).toContain('Đã nộp phần Đọc');
});

it('forgets answers of a skill that is closed', async () => {
    localStorage.setItem(
        'bandup.answer.u-1.e-1.l-1',
        JSON.stringify({ choices: ['A'], text: '', markedForReview: false }),
    );
    await open();
    await wait(2_000);
    expect(save).not.toHaveBeenCalled();
    expect(localStorage.getItem('bandup.answer.u-1.e-1.l-1')).toBeNull();
});

it('shows what was saved before after a reload', async () => {
    const [part] = exam().sections;
    get.mockImplementation(async () =>
        exam({
            sections: [
                { ...part, answers: [saved('r-2', { choices: ['C'] })] },
            ],
        }),
    );
    await open();
    expect(radio('r-2', 2).getAttribute('aria-checked')).toBe('true');
});

it('starts the next skill by itself after the break', async () => {
    get.mockImplementation(async () => onBreak({ startsAt: inSeconds(3) }));
    await open();
    expect(text()).toContain('Đã nộp phần Đọc');
    expect(text()).toContain('Viết');
    get.mockImplementation(async () => exam({ skill: 'WRITING' }));
    vi.mocked(api.getExamPaper).mockResolvedValue({
        examId: 'e-1',
        paper: papers.WRITING,
        recordings: [],
    });
    await wait(4_000);
    await settle();
    expect(document.querySelector('#q-w-1 textarea')).not.toBeNull();
});

it('ends the break at the wish of the learner', async () => {
    get.mockImplementation(async () => onBreak());
    vi.mocked(api.endBreak).mockResolvedValue(exam({ skill: 'WRITING' }));
    vi.mocked(api.getExamPaper).mockResolvedValue({
        examId: 'e-1',
        paper: papers.WRITING,
        recordings: [],
    });
    await open();
    await click('Bắt đầu phần Viết');
    await wait(20);
    expect(document.querySelector('#q-w-1 textarea')).not.toBeNull();
});

it('asks before it leaves the exam to the speaking room, and opens it once', async () => {
    get.mockImplementation(async () => submitted());
    vi.mocked(api.openSpeaking).mockResolvedValue(
        speaking({ state: 'OPEN', sessionId: 's-1' }),
    );
    await open();
    expect(text()).toContain('Buổi nói được ghi âm');
    expect(api.openSpeaking).not.toHaveBeenCalled();
    await click(t.speaking.enter);
    expect(api.openSpeaking).toHaveBeenCalledWith('e-1', choices);
    expect(router.push).toHaveBeenCalledWith('/mock-exams/e-1/room');
});

it('says that a busy room took no use, and lets the learner try again', async () => {
    get.mockImplementation(async () =>
        submitted({ sessionId: 's-1', endReason: 'BUSY' }),
    );
    await open();
    expect(text()).toContain(t.speaking.busy);
    expect(button(t.speaking.enter)).toBeDefined();
});

it.each(['OFF', 'LOCKED', 'EXHAUSTED'] as const)(
    'explains why nobody can speak: %s',
    async (access) => {
        get.mockImplementation(async () => submitted({ access }));
        await open();
        expect(text()).toContain(t.speaking.access[access].title);
        expect(button(t.speaking.enter)).toBeUndefined();
        expect(button(t.speaking.later)?.getAttribute('href')).toBe(
            '/mock-exams/e-1/result',
        );
    },
);

it('waits for a session that is closing, then goes to the result', async () => {
    get.mockImplementation(async () =>
        submitted({ state: 'OPEN', sessionId: 's-1' }),
    );
    await open();
    expect(button(t.speaking.goBack)?.getAttribute('href')).toBe(
        '/mock-exams/e-1/room',
    );
    get.mockImplementation(async () =>
        submitted({ state: 'GRADING', sessionId: 's-1' }),
    );
    await wait(3_500);
    await settle();
    expect(router.replace).toHaveBeenCalledWith('/mock-exams/e-1/result');
});

it('leaves speaking out only after asking', async () => {
    get.mockImplementation(async () => submitted());
    vi.mocked(api.skipSpeaking).mockResolvedValue(
        speaking({ state: 'SKIPPED' }),
    );
    await open();
    await click(t.speaking.skip.open);
    expect(api.skipSpeaking).not.toHaveBeenCalled();
    await click(
        [...dialog()!.querySelectorAll('button')].find(
            (b) => b.textContent === t.speaking.skip.open,
        )!,
    );
    expect(router.replace).toHaveBeenCalledWith('/mock-exams/e-1/result');
});

it('leads back to the lobby from an exam that was given up', async () => {
    get.mockImplementation(async () =>
        exam({ stage: 'ABANDONED', skill: null }),
    );
    await open();
    expect(button(t.abandoned.again)?.getAttribute('href')).toBe(
        '/mock-exams/tests/t-1',
    );
});
