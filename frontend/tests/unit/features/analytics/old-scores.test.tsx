// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/analytics/api/analytics';
import { OldScores } from '@/features/analytics/components/old-scores';
import { examDays, scoresSchema } from '@/features/analytics/schemas/scores';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { click, setup, text, write } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/analytics/api/analytics');
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn() } }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const t = messages.placement.scores;
const screen = setup();
const report = vi.mocked(api.reportScores);
const input = (name: string) =>
    document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
const pick = async (day: string) => {
    await click(t.chooseDate);
    await click(
        document.querySelector<HTMLElement>(`[data-day="${day}"] button`)!,
    );
};
const open = (targetExam = 'VSTEP') =>
    screen.render(<OldScores />, { profile: { targetExam } });

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({
        now: new Date('2026-12-25T03:00:00Z'),
        shouldAdvanceTime: true,
    });
});
afterEach(() => void vi.useRealTimers());

it('sends the skills that were filled in, also with a comma', async () => {
    await open('IELTS');
    await pick('2026-12-01');
    await write(input('scores.LISTENING'), '6,5');
    await write(input('scores.SPEAKING'), '6');
    await click(t.save);
    expect(report.mock.calls[0][0]).toEqual({
        exam: 'IELTS',
        takenOn: '2026-12-01',
        scores: [
            { skill: 'LISTENING', score: 6.5 },
            { skill: 'SPEAKING', score: 6 },
        ],
    });
    expect(router.push).toHaveBeenCalledWith('/progress');
    expect(toast.success).toHaveBeenCalled();
});

it.each([
    ['', t.errors.empty],
    ['6.2', 'Từ 0 đến 10, bước 0,5.'],
    ['11', 'Từ 0 đến 10, bước 0,5.'],
    ['abc', 'Từ 0 đến 10, bước 0,5.'],
])('refuses "%s"', async (score, reason) => {
    await open();
    await pick('2026-12-01');
    await write(input('scores.LISTENING'), score);
    await click(t.save);
    expect(document.querySelector('[role=alert]')?.textContent).toBe(reason);
    expect(report).not.toHaveBeenCalled();
});

it('hands the scores on instead of showing the progress', async () => {
    const onSaved = vi.fn();
    await screen.render(<OldScores onSaved={onSaved} />, {
        profile: { targetExam: 'VSTEP' },
    });
    await pick('2026-12-01');
    await write(input('scores.READING'), '5');
    await click(t.save);
    expect(onSaved).toHaveBeenCalledWith({
        exam: 'VSTEP',
        takenOn: '2026-12-01',
        scores: [{ skill: 'READING', score: 5 }],
    });
    expect(router.push).not.toHaveBeenCalled();
});

it('needs a day, and offers none after today', async () => {
    await open();
    await write(input('scores.LISTENING'), '6');
    await click(t.save);
    expect(document.querySelector('[role=alert]')?.textContent).toBe(
        t.errors.date,
    );
    await click(t.chooseDate);
    const day = (iso: string) =>
        document.querySelector<HTMLButtonElement>(`[data-day="${iso}"] button`);
    expect(day('2026-12-25')!.disabled).toBe(false);
    expect(day('2026-12-26')!.disabled).toBe(true);
});

it.each([
    ['2024-12-24', false],
    ['2024-12-25', true],
    ['2026-12-25', true],
    ['2026-12-26', false],
])('counts the exam day %s: %s', (takenOn, success) => {
    const scores = { LISTENING: '6', READING: '', WRITING: '', SPEAKING: '' };
    expect(
        scoresSchema.safeParse({ exam: 'VSTEP', takenOn, scores }).success,
    ).toBe(success);
});

it('checks again when the exam changes', async () => {
    await open();
    await pick('2026-12-01');
    await write(input('scores.LISTENING'), '9.5');
    report.mockRejectedValue(new ApiError(502, 'SERVICE_UNAVAILABLE'));
    await click(t.save);
    expect(text()).toContain(messages.errors.SERVICE_UNAVAILABLE);
    await click('IELTS');
    expect(text()).toContain('Từ 1 đến 9, bước 0,5.');
    expect(document.querySelectorAll('[aria-invalid=true]')).toHaveLength(1);
});

it('counts two years by the calendar', () => {
    expect(examDays(new Date(2028, 1, 29))).toEqual({
        min: '2026-02-28',
        max: '2028-02-29',
    });
});
