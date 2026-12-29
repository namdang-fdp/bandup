// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { AttemptHistory } from '@/features/practice/components/attempt-history';
import { periodOf } from '@/features/practice/utils/periods';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import { score, summary } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.practice.history;
const screen = setup();
const list = vi.mocked(api.listAttempts);
const show = (...rows: api.AttemptSummary[]) =>
    list.mockResolvedValue({ data: rows, meta: { total: rows.length } });
const open = (search = '') => {
    history.replaceState(null, '', `/attempts${search}`);
    return screen.render(<AttemptHistory />);
};
const row = (title: string) =>
    [...document.querySelectorAll('li')].find((li) =>
        li.textContent!.includes(title),
    )!;

beforeEach(() => {
    vi.resetAllMocks();
    show();
});
afterEach(() => void vi.unstubAllGlobals());

it.each([
    // Thursday 24 December 2026, on the clock of this browser.
    [new Date(2026, 11, 24, 0, 5), 'today'],
    [new Date(2026, 11, 23, 23, 59), 'week'],
    [new Date(2026, 11, 21, 0, 0), 'week'],
    [new Date(2026, 11, 20, 23, 59), '2026-12'],
    [new Date(2026, 10, 30), '2026-11'],
    [new Date(2025, 11, 24), '2025-12'],
])('puts %s under %s', (moment, period) => {
    const now = new Date(2026, 11, 24, 10);
    expect(periodOf(moment.toISOString(), now)).toBe(period);
});

it('starts the week on Monday, also on a Sunday', () => {
    const sunday = new Date(2026, 11, 27, 10);
    expect(periodOf(new Date(2026, 11, 21).toISOString(), sunday)).toBe('week');
    expect(periodOf(new Date(2026, 11, 20).toISOString(), sunday)).toBe(
        '2026-12',
    );
});

it('groups attempts by when they started', async () => {
    // Safari has it from 17.4 on only.
    vi.stubGlobal('Map', class extends Map {});
    Object.defineProperty(Map, 'groupBy', { value: undefined });
    show(
        summary({ id: 'a-1', startedAt: new Date().toISOString() }),
        summary({ id: 'a-2', startedAt: '2025-03-04T03:00:00Z' }),
        summary({ id: 'a-3', startedAt: '2025-03-02T03:00:00Z' }),
    );
    await open();
    expect(
        [...document.querySelectorAll('h2')].map((h) => h.textContent),
    ).toEqual([t.today, 'Tháng 3 năm 2025']);
});

it('shows a score, how far it got, and where it leads', async () => {
    show(
        summary({
            id: 'whole',
            testTitle: 'Đủ bài',
            status: 'GRADED',
            partCodes: [1, 2, 3, 4].map((n) => `READING_PASSAGE_${n}`),
            scores: [
                score({
                    rawScore: 28,
                    maxScore: 40,
                    scaledScore: 7,
                    scale: 'VSTEP_10',
                }),
            ],
        }),
        summary({
            id: 'part',
            testTitle: 'Lẻ bài',
            status: 'GRADED',
            partCodes: ['READING_PASSAGE_2'],
            scores: [score()],
        }),
        summary({
            id: 'letter',
            testTitle: 'Thư',
            status: 'SUBMITTED',
            partCodes: ['WRITING_TASK_1'],
        }),
        summary({ id: 'open', testTitle: 'Dở' }),
        summary({ id: 'left', testTitle: 'Giữa chừng', status: 'ABANDONED' }),
    );
    await open();
    expect(row('Đủ bài').textContent).toContain('7.0/10');
    expect(row('Đủ bài').textContent).toContain('ước tính');
    expect(row('Đủ bài').textContent).toContain('28/40 câu');
    expect(row('Đủ bài').textContent).toContain('VSTEP · Đọc ·');
    expect(row('Lẻ bài').textContent).toContain('7/10 câu');
    expect(row('Lẻ bài').textContent).toContain('Đọc: Bài đọc 2');
    expect(row('Lẻ bài').textContent).not.toContain('ước tính');
    expect(row('Thư').textContent).toContain(messages.practice.notGraded);
    expect(row('Giữa chừng').textContent).toContain(t.status.ABANDONED);
    const links = (title: string) =>
        [...row(title).querySelectorAll('a')].map((a) =>
            a.getAttribute('href'),
        );
    expect(links('Đủ bài')).toEqual(['/attempts/whole/result']);
    expect(links('Thư')).toEqual(['/attempts/letter/result']);
    expect(links('Dở')).toEqual(['/attempts/open']);
    expect(links('Giữa chừng')).toEqual([]);
});

it('shows a grade of writing as a grade, not as right answers', async () => {
    const essay = score({ skill: 'WRITING', rawScore: 6, maxScore: 10 });
    show(
        summary({
            id: 'letter',
            testTitle: 'Thư',
            status: 'GRADED',
            partCodes: ['WRITING_TASK_1'],
            scores: [essay],
        }),
        summary({
            id: 'both',
            testTitle: 'Đọc với Viết',
            status: 'GRADED',
            partCodes: ['READING_PASSAGE_1', 'WRITING_TASK_1'],
            scores: [score(), essay],
        }),
    );
    await open();
    expect(row('Thư').textContent).toContain('6.0/10 ước tính');
    expect(row('Thư').textContent).not.toContain('câu');
    expect(row('Đọc với Viết').textContent).toContain('Đọc 7/10 câu');
    expect(row('Đọc với Viết').textContent).toContain('Viết 6.0/10 ước tính');
});

it('gives an open attempt up from the list', async () => {
    show(summary({ id: 'open' }));
    vi.mocked(api.abandonAttempt).mockResolvedValue({} as never);
    await open();
    await click(messages.practice.abandon.open);
    await click(messages.practice.abandon.confirm);
    expect(api.abandonAttempt).toHaveBeenCalledWith('open');
});

it('filters by state and skill, twenty at a time', async () => {
    list.mockResolvedValue({ data: [summary()], meta: { total: 41 } });
    await open();
    expect(list).toHaveBeenLastCalledWith({
        status: undefined,
        skill: undefined,
        page: 0,
        size: 20,
    });
    for (const [name, status] of [
        [t.status.IN_PROGRESS, 'IN_PROGRESS'],
        [t.status.GRADED, 'GRADED'],
        [t.status.SUBMITTED, 'SUBMITTED'],
    ]) {
        await click(
            [...document.querySelectorAll<HTMLElement>('[role=radio]')].find(
                (b) => b.textContent === name,
            )!,
        );
        expect(list.mock.lastCall![0]).toMatchObject({ status: [status] });
    }
    await click('Đọc');
    expect(list.mock.lastCall![0]).toMatchObject({
        status: ['SUBMITTED'],
        skill: 'READING',
    });
    await click(messages.content.list.next);
    expect(list.mock.lastCall![0]).toMatchObject({ page: 1 });
});

it('leads to the tests when nothing was taken yet', async () => {
    await open();
    expect(text()).toContain(t.emptyTitle);
    expect(button(messages.practice.title)!.getAttribute('href')).toBe(
        '/practice',
    );
});

it('offers to clear filters that match nothing', async () => {
    await open('?status=GRADED');
    expect(text()).not.toContain(t.emptyTitle);
    await click(messages.content.list.clear);
    expect(location.search).toBe('');
});

it('ignores a filter nobody offers, and says when it cannot load', async () => {
    list.mockRejectedValue(new ApiError(503, 'UNAVAILABLE'));
    await open('?status=NONSENSE&skill=SPEAKING');
    expect(list.mock.calls[0][0]).toMatchObject({
        status: undefined,
        skill: undefined,
    });
    expect(document.querySelector('[role=alert]')).not.toBeNull();
    show(summary());
    await click(messages.content.retry);
    expect(text()).toContain('Chuyến tàu sớm');
});

it('names an attempt at a test that is gone', async () => {
    const gone = messages.practice.removed.title;
    show(summary({ id: 'gone', testTitle: null, status: 'GRADED' }));
    await open();
    expect(row(gone).querySelector('a')!.getAttribute('href')).toBe(
        '/attempts/gone/result',
    );
});
