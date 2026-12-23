// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { Attempt } from '@/features/practice/components/attempt';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { click, settle, setup, text, write } from '../../render';
import { attempt, group, paper, question, saved, section } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.practice.attempt;
const screen = setup();
const save = vi.mocked(api.saveAnswers);
const submit = vi.mocked(api.submitAttempt);
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = (address = '/attempts/a-1') => {
    history.replaceState(null, '', address);
    return screen.render(<Attempt id="a-1" />, { id: 'u-1' });
};
const reading = '/attempts/a-1?part=READING_PASSAGE_1';
const radio = (question: string, n: number) =>
    document.querySelectorAll<HTMLElement>(`#q-${question} [role=radio]`)[n];
const dialog = () => document.querySelector<HTMLElement>('[role=alertdialog]');
const number = (label: string) =>
    [...document.querySelectorAll<HTMLElement>('nav button[aria-label]')].find(
        (b) => b.getAttribute('aria-label')!.startsWith(label),
    )!;

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.resetAllMocks();
    localStorage.clear();
    router.replace.mockImplementation(() => {});
    router.push.mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.mocked(api.serverNow).mockImplementation(() => Date.now());
    vi.mocked(api.getAttempt).mockResolvedValue(attempt());
    vi.mocked(api.getPaper).mockResolvedValue(paper());
    save.mockResolvedValue(attempt());
    submit.mockResolvedValue({
        ...attempt({ status: 'GRADED' }),
        sections: [],
        scores: [],
        ungradedSkills: [],
    } as unknown as api.AttemptResult);
});
afterEach(() => {
    // The answers are for the result page, and must not be asked for before.
    expect(api.getResult).not.toHaveBeenCalled();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('shows one part at a time and keeps it in the address', async () => {
    await open();
    expect(document.querySelector('#q-l-1')).not.toBeNull();
    expect(document.querySelector('#q-r-1')).toBeNull();
    await click('Đọc · Bài đọc 1');
    expect(document.querySelector('#q-l-1')).toBeNull();
    expect(text()).toContain('Nhà ga mở cửa lúc năm giờ.');
    expect(location.search).toBe('?part=READING_PASSAGE_1');
});

it('opens the part of the address, else the first', async () => {
    await open(reading);
    expect(document.querySelector('#q-r-1')).not.toBeNull();
    await open('/attempts/a-1?part=NONSENSE');
    await screen.render(<Attempt key="again" id="a-1" />, { id: 'u-1' });
    expect(document.querySelector('#q-l-1')).not.toBeNull();
});

it('keeps the answers and the place in the recording between parts', async () => {
    await open();
    const audio = document.querySelector('audio')!;
    Object.defineProperty(audio, 'readyState', { value: 1 });
    audio.currentTime = 33;
    await act(async () => audio.dispatchEvent(new Event('timeupdate')));
    await click(radio('l-1', 1));
    await click('Đọc · Bài đọc 1');
    await click('Nghe · Phần 1');
    expect(radio('l-1', 1).ariaChecked).toBe('true');
    expect(text()).toContain('00:33');
});

it('goes to a question, in another part too', async () => {
    await open();
    await click(number('Câu 2'));
    expect(document.activeElement?.id).toBe('q-l-2');
    expect(number('Câu 2').getAttribute('aria-current')).toBe('true');
    await click(t.next);
    expect(document.activeElement?.id).toBe('q-r-1');
    await click(t.previous);
    expect(document.activeElement?.id).toBe('q-l-2');
});

it('marks a question and counts what is answered', async () => {
    await open();
    expect(text()).toContain('0/2 câu phần này');
    expect(text()).toContain('0/5 câu cả bài');
    await click(radio('l-1', 0));
    await click('Đánh dấu câu 2');
    expect(text()).toContain('1/2 câu phần này');
    expect(number('Câu 1').ariaLabel).toContain(t.look.answered);
    expect(number('Câu 2').ariaLabel).toContain(t.look.blank);
    expect(number('Câu 2').ariaLabel).toContain(t.flagged);
    await wait(1000);
    expect(save.mock.calls[0][1]).toEqual([
        { questionId: 'l-1', choices: ['A'], text: '', markedForReview: false },
        { questionId: 'l-2', choices: [], text: '', markedForReview: true },
    ]);
});

it('says whether the answers are safe', async () => {
    await open();
    const live = () => ({
        textContent: [
            ...document.querySelectorAll('[aria-live=polite], [role=status]'),
        ]
            .map((element) => element.textContent)
            .join(' '),
    });
    expect(live().textContent).toContain(t.saved);
    let done!: (now: api.Attempt) => void;
    save.mockReturnValueOnce(new Promise((resolve) => (done = resolve)));
    await click(radio('l-1', 0));
    await wait(1000);
    expect(live().textContent).toContain(t.saving);
    const now = attempt();
    now.sections[0].answers = [saved('l-1', { choices: ['A'] })];
    await act(async () => done(now));
    await settle();
    expect(live().textContent).toContain('Đã lưu');

    save.mockRejectedValueOnce(new ApiError(null, 'NETWORK'));
    await click(radio('l-1', 1));
    await click(radio('l-2', 1));
    await wait(1000);
    expect(live().textContent).toContain('Mất mạng. 2 câu');

    save.mockRejectedValueOnce(new ApiError(503, 'UNAVAILABLE'));
    await wait(15_000);
    expect(live().textContent).toContain('2 câu chưa lưu được');
    save.mockResolvedValueOnce(now);
    await click(t.retry);
    expect(live().textContent).toContain('Đã lưu');
});

it('asks before it submits, and points to what is missing', async () => {
    const now = attempt();
    now.sections[0].answers = [
        saved('l-1', { choices: ['A'] }),
        saved('l-2', { choices: ['A'], markedForReview: true }),
    ];
    vi.mocked(api.getAttempt).mockResolvedValue(now);
    await open();
    await click(t.submit);
    expect(dialog()!.textContent).toContain('Còn 3 câu chưa trả lời');
    expect(dialog()!.textContent).toContain('1 câu đã đánh dấu');
    expect(dialog()!.textContent).toContain(messages.practice.start.writing);
    const missing = [...dialog()!.querySelectorAll('button')].find((b) =>
        b.ariaLabel?.startsWith('Câu 2'),
    )!;
    await click(missing);
    expect(dialog()).toBeNull();
    expect(submit).not.toHaveBeenCalled();
    expect(document.querySelector('#q-l-2, #q-r-2')).toBe(
        document.activeElement,
    );
});

const confirm = async () => {
    await click(t.submit);
    const sure = [...dialog()!.querySelectorAll('button')].at(-1)!;
    return sure;
};

it('sends the last answers before it submits, once', async () => {
    const order: string[] = [];
    save.mockImplementation(async () => (order.push('save'), attempt()));
    const result = await submit('a-1');
    submit.mockClear();
    let done = () => {};
    submit.mockImplementation(() => {
        order.push('submit');
        return new Promise((resolve) => (done = () => resolve(result)));
    });
    await open();
    await click(radio('l-1', 0));
    const sure = await confirm();
    await click(sure);
    await click(sure);
    expect(order).toEqual(['save', 'submit']);
    await act(async () => done());
    await settle();
    expect(router.replace).toHaveBeenCalledWith('/attempts/a-1/result');
    expect(localStorage.length).toBe(0);
});

it('does not submit while an answer has not arrived', async () => {
    await open();
    await click(radio('l-1', 0));
    save.mockRejectedValue(new ApiError(null, 'NETWORK'));
    await click(await confirm());
    expect(submit).not.toHaveBeenCalled();
    expect(dialog()!.textContent).toContain('Còn 1 câu chưa gửi được');
    expect(localStorage.length).toBe(1);
});

it('says why submitting failed and keeps the paper open', async () => {
    submit.mockRejectedValueOnce(new ApiError(503, 'UNAVAILABLE'));
    await open();
    await click(await confirm());
    expect(dialog()!.querySelector('[role=alert]')).not.toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
});

it.each(['SUBMITTED', 'GRADING', 'GRADED'] as const)(
    'sends a %s attempt to its result',
    async (status) => {
        vi.mocked(api.getAttempt).mockResolvedValue(attempt({ status }));
        await open();
        expect(router.replace).toHaveBeenCalledWith('/attempts/a-1/result');
        expect(document.querySelector('#q-l-1')).toBeNull();
    },
);

it('offers to take an abandoned one again, the same way', async () => {
    vi.mocked(api.getAttempt).mockResolvedValue(
        attempt({ status: 'ABANDONED', deadlineAt: '2026-12-24T01:40:00Z' }),
    );
    vi.mocked(api.startAttempt).mockResolvedValue(attempt({ id: 'a-2' }));
    await open();
    expect(text()).toContain(t.abandonedTitle);
    await click(t.again);
    expect(vi.mocked(api.startAttempt).mock.calls[0][0]).toEqual({
        testId: 't-1',
        sectionIds: attempt().sections.map(({ sectionId }) => sectionId),
        timeLimitSeconds: 2400,
    });
    expect(router.push).toHaveBeenCalledWith('/attempts/a-2');
});

it('does not say whose attempt it is', async () => {
    vi.mocked(api.getAttempt).mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    vi.mocked(api.getPaper).mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await open();
    expect(text()).toContain(messages.status.notFoundTitle);
});

it('writes beside the task, as plain text', async () => {
    await open('/attempts/a-1?part=WRITING_TASK_1');
    expect(text()).toContain('Viết thư cho bạn.');
    await write(document.querySelector('textarea')!, '<b>Hi</b> there');
    expect(document.querySelector('#q-w-1 b')).toBeNull();
    expect(text()).toContain('2 từ');
});

it('counts both numbers of a question with two answers', async () => {
    vi.mocked(api.getPaper).mockResolvedValue(
        paper({
            sections: [
                section('READING_PASSAGE_1', [
                    group('MULTI_RESPONSE', [question(21, { points: 2 })]),
                ]),
            ],
        }),
    );
    await open();
    expect(text()).toContain('0/2 câu phần này');
    expect(number('Câu 21–22')).toBeTruthy();
});
