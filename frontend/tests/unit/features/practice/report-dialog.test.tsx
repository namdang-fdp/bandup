// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { Attempt } from '@/features/practice/components/attempt';
import { AttemptResult } from '@/features/practice/components/attempt-result';
import { AttemptReview } from '@/features/practice/components/attempt-review';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text, write } from '../../render';
import { attempt, paper, result } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn() } }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const t = messages.practice.report;
const screen = setup();
const report = vi.mocked(api.reportTest);
const dialog = () => document.querySelector<HTMLElement>('[role=dialog]');
const reasons = () =>
    [...dialog()!.querySelectorAll<HTMLElement>('label:has([role=radio])')].map(
        (label) => label.textContent,
    );
const pick = (reason: string) =>
    click(
        [...dialog()!.querySelectorAll('label')]
            .find((label) => label.textContent === reason)!
            .querySelector<HTMLElement>('[role=radio]')!,
    );

beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.mocked(api.serverNow).mockImplementation(() => Date.now());
    vi.mocked(api.getAttempt).mockResolvedValue(attempt());
    vi.mocked(api.getPaper).mockResolvedValue(paper());
    vi.mocked(api.getResult).mockResolvedValue(result());
    report.mockResolvedValue({} as never);
});

it('does not offer a wrong answer while the test is taken', async () => {
    history.replaceState(null, '', '/attempts/a-1');
    await screen.render(<Attempt id="a-1" />, { id: 'u-1' });
    await click('Báo lỗi câu 1');
    expect(reasons()).not.toContain(t.reasons.WRONG_ANSWER);
    expect(text()).toContain(t.later);
    await click(t.send);
    expect(text()).toContain(t.missing);
    expect(report).not.toHaveBeenCalled();
    await pick(t.reasons.BROKEN_MEDIA);
    expect(text()).not.toContain(t.missing);
    await write(dialog()!.querySelector('textarea')!, '  <b>rè</b>  ');
    await click(t.send);
    expect(report).toHaveBeenCalledWith('a-1', {
        questionId: 'l-1',
        reason: 'BROKEN_MEDIA',
        note: '<b>rè</b>',
    });
    expect(dialog()).toBeNull();
    expect(toast.success).toHaveBeenCalled();
    // Reporting is no answer, and must not ask for the right ones.
    expect(api.saveAnswers).not.toHaveBeenCalled();
    expect(api.getResult).not.toHaveBeenCalled();
});

it('offers a wrong answer in the review, but not for the whole test', async () => {
    history.replaceState(null, '', '/attempts/a-1/review');
    await screen.render(<AttemptReview id="a-1" />);
    await click('Báo lỗi câu 2');
    await pick(t.reasons.WRONG_ANSWER);
    await click(t.test);
    expect(reasons()).not.toContain(t.reasons.WRONG_ANSWER);
    // The reason went with it.
    await click(t.send);
    expect(report).not.toHaveBeenCalled();
    await click('Câu 2');
    await pick(t.reasons.WRONG_ANSWER);
    await click(t.send);
    expect(report).toHaveBeenCalledWith('a-1', {
        questionId: 'l-2',
        reason: 'WRONG_ANSWER',
        note: undefined,
    });
});

it('reports the whole test from the result and keeps the note when it fails', async () => {
    history.replaceState(null, '', '/attempts/a-1/result');
    report.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', undefined, 6));
    await screen.render(<AttemptResult id="a-1" />);
    await click(messages.practice.result.report);
    expect(button(t.test)).toBeUndefined();
    await pick(t.reasons.COPYRIGHT);
    await write(dialog()!.querySelector('textarea')!, 'Sách X');
    await click(t.send);
    expect(dialog()!.textContent).toContain('6 giây');
    expect(dialog()!.querySelector('textarea')!.value).toBe('Sách X');
    expect(report.mock.lastCall![1].questionId).toBeUndefined();
});
