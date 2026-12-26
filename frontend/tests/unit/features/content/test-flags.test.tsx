// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as flags from '@/features/content/api/flags';
import * as api from '@/features/content/api/tests';
import { MyTest } from '@/features/content/components/my-test';
import { ReviewQueue } from '@/features/content/components/review-queue';
import { TestFlags } from '@/features/content/components/test-flags';
import { TestReview } from '@/features/content/components/test-review';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import { draft } from './fixtures';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/content/api/tests');
vi.mock('@/features/content/api/flags');

const t = messages.content.flags;
const screen = setup();
const reviewer = {
    id: 'reviewer-1',
    permissions: ['content:write', 'content:review', 'content:publish'],
};
const flag = (changes: Partial<flags.TestFlag> = {}): flags.TestFlag => ({
    id: 'f-1',
    testId: 'test-1',
    testTitle: 'Ga tàu',
    testStatus: 'PUBLISHED',
    testCreatedBy: 'author-1',
    questionId: 'q-3',
    partCode: 'READING_PASSAGE_1',
    questionNumber: 1,
    reason: 'TYPO',
    note: null,
    replaced: false,
    packageId: null,
    packageTitle: null,
    createdAt: '2026-12-26T03:00:00Z',
    ...changes,
});
const answer = (...rows: flags.TestFlag[]) =>
    vi
        .mocked(flags.listFlags)
        .mockResolvedValue({ data: rows, meta: { total: rows.length } });

beforeEach(() => {
    vi.clearAllMocks();
    history.replaceState(null, '', '/admin/tests/flags');
    vi.mocked(api.getReviews).mockResolvedValue([]);
    vi.mocked(flags.getMyFlags).mockResolvedValue([]);
});

it('shows a note as plain text and leads to the question', async () => {
    answer(flag({ note: '<b>Sai</b> [x](https://evil.test)' }));
    await screen.render(<TestFlags />, reviewer);
    expect(text()).toContain('<b>Sai</b> [x](https://evil.test)');
    expect(document.querySelector('main b, li b, a[href*=evil]')).toBeNull();
    const link = button('Ga tàu')!;
    expect(link.getAttribute('href')).toBe('/admin/tests/test-1?question=q-3');
    expect(link.textContent).toContain('Câu 1');
    expect(text()).not.toContain(t.urgent);
});

it('marks what may break the law and what has a newer version', async () => {
    answer(
        flag({
            reason: 'COPYRIGHT',
            questionId: null,
            partCode: null,
            questionNumber: null,
            replaced: true,
            testStatus: 'ARCHIVED',
        }),
    );
    await screen.render(<TestFlags />, reviewer);
    expect(text()).toContain(t.urgent);
    expect(text()).toContain(t.replaced);
    expect(button('Ga tàu')!.textContent).toContain(t.whole);
    expect(button('Ga tàu')!.getAttribute('href')).toBe('/admin/tests/test-1');
});

it('closes a report and reads the list again', async () => {
    answer(flag());
    vi.mocked(flags.resolveFlag).mockResolvedValue({} as never);
    await screen.render(<TestFlags />, reviewer);
    answer();
    await click(t.resolve);
    expect(vi.mocked(flags.resolveFlag).mock.lastCall![0]).toBe('f-1');
    expect(text()).toContain(t.empty);
    expect(flags.dismissFlag).not.toHaveBeenCalled();
});

it('says when somebody else was faster, and shows the list as it is now', async () => {
    answer(flag());
    vi.mocked(flags.dismissFlag).mockRejectedValue(
        new ApiError(409, 'FLAG_CLOSED'),
    );
    await screen.render(<TestFlags />, reviewer);
    answer();
    await click(t.dismiss);
    expect(toast.error).toHaveBeenCalledWith(
        expect.anything(),
        messages.errors.FLAG_CLOSED,
    );
    expect(text()).toContain(t.empty);
});

it('leaves the reports about an own test to others, except for administrators', async () => {
    answer(flag({ testCreatedBy: 'reviewer-1' }));
    await screen.render(<TestFlags />, reviewer);
    expect(text()).toContain(t.own);
    expect(button(t.resolve)).toBeUndefined();
    await screen.render(<TestFlags key="admin" />, {
        ...reviewer,
        permissions: [...reviewer.permissions, 'user:manage'],
    });
    expect(button(t.resolve)).toBeDefined();
});

it('goes back to the first page when the last one is empty', async () => {
    history.replaceState(null, '', '/admin/tests/flags?page=2');
    vi.mocked(flags.listFlags).mockImplementation(async ({ page }) => ({
        data: page ? [] : [flag()],
        meta: { total: 1 },
    }));
    await screen.render(<TestFlags />, reviewer);
    expect(location.search).toBe('');
    expect(text()).toContain('Ga tàu');
});

it('counts the open reports on the review page', async () => {
    vi.mocked(api.listTests).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    vi.mocked(flags.listFlags).mockResolvedValue({
        data: [flag()],
        meta: { total: 7 },
    });
    await screen.render(<ReviewQueue />, reviewer);
    expect(button('7 báo lỗi')!.getAttribute('href')).toBe(
        '/admin/tests/flags',
    );
});

it('opens the part of a reported question', async () => {
    history.replaceState(null, '', '/admin/tests/test-1?question=q-3');
    vi.mocked(api.getTest).mockResolvedValue({
        ...draft(),
        status: 'PUBLISHED',
    });
    await screen.render(<TestReview id="test-1" />, reviewer);
    expect(document.activeElement?.id).toBe('q-3');
});

it('shows authors where and why, and goes to the question each time', async () => {
    vi.mocked(api.getTest).mockResolvedValue({
        ...draft(),
        status: 'PUBLISHED',
    });
    vi.mocked(flags.getMyFlags).mockResolvedValue([
        {
            questionId: null,
            partCode: null,
            questionNumber: null,
            reason: 'BROKEN_MEDIA',
        },
        {
            questionId: 'q-3',
            partCode: 'READING_PASSAGE_1',
            questionNumber: 1,
            reason: 'TYPO',
        },
    ]);
    await screen.render(<MyTest id="test-1" />);
    expect(text()).toContain(t.mine);
    expect(text()).toContain(t.whole);
    for (let i = 0; i < 2; i++) {
        await click('Câu 1');
        expect(document.activeElement?.id).toBe('q-3');
        (document.activeElement as HTMLElement).blur();
    }
});

it('does not ask about a draft, which nobody can have taken', async () => {
    vi.mocked(api.getTest).mockResolvedValue({
        ...draft(),
        status: 'IN_REVIEW',
    });
    await screen.render(<MyTest id="test-1" />);
    expect(flags.getMyFlags).not.toHaveBeenCalled();
    expect(text()).not.toContain(t.mine);
});

it('leads to the package a test came in', async () => {
    answer(flag({ packageId: 'p-1', packageTitle: 'Sách X' }));
    await screen.render(<TestFlags />, reviewer);
    expect(button('Lô “Sách X”')!.getAttribute('href')).toBe(
        '/admin/intake/p-1',
    );
});
