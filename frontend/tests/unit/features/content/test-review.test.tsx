// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as imports from '@/features/content/api/ai-imports';
import * as api from '@/features/content/api/tests';
import { MyTest } from '@/features/content/components/my-test';
import { ReviewQueue } from '@/features/content/components/review-queue';
import { ReadingContext } from '@/components/reading';
import { TestReview } from '@/features/content/components/test-review';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { draft } from './fixtures';
import { button, click, settle, setup, text, write } from '../../render';

const router = vi.hoisted(() => ({ push: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => ({
    useRouter: () => router,
    usePathname: () => '/admin/tests',
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/content/api/tests');
vi.mock('@/features/content/api/flags');
vi.mock('@/features/content/api/ai-imports');

const c = messages.content;
const screen = setup();
const reviewer = {
    id: 'reviewer-1',
    permissions: ['content:write', 'content:review', 'content:publish'],
};
const step = (
    id: string,
    action: api.TestReview['action'],
    note: string | null = null,
): api.TestReview => ({
    id,
    action,
    note,
    actorName: action === 'SUBMIT' ? 'An' : 'Minh',
    createdAt: '2026-12-20T03:00:00Z',
});
const history = vi.mocked(api.getReviews);
const read = vi.mocked(api.getTest);
const open = (as = reviewer) => screen.render(<TestReview id="test-1" />, as);

beforeEach(() => {
    vi.resetAllMocks();
    history.mockResolvedValue([
        step('s-1', 'SUBMIT'),
        step('r-1', 'REQUEST_CHANGES', 'Câu 11 <b>sai</b>'),
        step('s-2', 'SUBMIT'),
    ]);
    read.mockResolvedValue({ ...draft(), status: 'IN_REVIEW' });
    vi.mocked(imports.getTestSource).mockResolvedValue({
        files: [],
        marks: [],
    });
});

it('shows all the text AI read, and says that some of it is hidden', async () => {
    await open();
    expect(text()).not.toContain(c.origin.review);
    vi.mocked(imports.getTestSource).mockResolvedValue({
        files: [
            {
                name: 'De 3.pdf',
                role: 'TEST',
                mimeType: 'application/pdf',
                pageCount: 1,
                url: null,
                pages: [
                    {
                        number: 1,
                        text: 'Rivers <b>move</b> sand. the answer is B',
                        hidden: ['the answer is B'],
                        scan: false,
                    },
                ],
            },
        ],
        marks: [],
    });
    await screen.render(<TestReview id="test-2" />, reviewer);
    expect(imports.getTestSource).toHaveBeenLastCalledWith('admin', 'test-2');
    expect(text()).toContain(c.origin.reviewHidden);
    await click(c.origin.review);
    expect(text()).toContain('De 3.pdf');
    expect(text()).toContain('Rivers <b>move</b> sand. the answer is B');
});

it('says when the text could not be loaded', async () => {
    vi.mocked(imports.getTestSource).mockRejectedValue(
        new ApiError(503, 'UNAVAILABLE'),
    );
    await open();
    expect(document.querySelector('[role=alert]')).not.toBeNull();
    expect(button(c.review.publish)).toBeDefined();
});

it('reads the history first, so it never publishes a version it did not show', async () => {
    let answer: (steps: api.TestReview[]) => void = () => {};
    history.mockReturnValue(new Promise((done) => (answer = done)));
    await open();
    expect(read).not.toHaveBeenCalled();
    await act(async () => answer([step('s-1', 'SUBMIT')]));
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    expect(text()).toContain('An gửi duyệt');
});

it('does not change what is on screen when the window is used again', async () => {
    await open();
    await act(async () => {
        window.dispatchEvent(new Event('focus'));
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('online'));
    });
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
});

it('publishes the submission that was read', async () => {
    vi.mocked(api.publishTest).mockResolvedValue({} as never);
    await open();
    expect(text()).toContain('gửi lần 2');
    expect(text()).toContain('Câu 11 <b>sai</b>');
    await click(c.review.publish);
    expect(api.publishTest).toHaveBeenCalledWith('test-1', 's-2');
    expect(router.push).toHaveBeenCalledWith('/admin/tests');
});

it('loads a newer submission and asks to read again', async () => {
    vi.mocked(api.publishTest).mockRejectedValue(
        new ApiError(409, 'SUBMISSION_OUTDATED'),
    );
    await open();
    history.mockResolvedValue([step('s-1', 'SUBMIT'), step('s-3', 'SUBMIT')]);
    read.mockResolvedValue({
        ...draft(),
        status: 'IN_REVIEW',
        title: 'Newer',
    });
    await click(c.review.publish);
    await settle();
    expect(text()).toContain(c.review.changed);
    expect(document.querySelector('h1')!.textContent).toBe('Newer');
    expect(api.publishTest).toHaveBeenCalledTimes(1);
    vi.mocked(api.publishTest).mockResolvedValue({} as never);
    await click(c.review.publish);
    expect(api.publishTest).toHaveBeenLastCalledWith('test-1', 's-3');
});

it('says so when new links come with a newer submission', async () => {
    await open();
    history.mockResolvedValue([step('s-3', 'SUBMIT')]);
    await act(async () =>
        document.querySelector('audio')!.dispatchEvent(new Event('error')),
    );
    await settle();
    expect(text()).toContain(c.review.changed);
});

it('lets nobody decide on their own test', async () => {
    await open({ ...reviewer, id: 'author-1' });
    expect(text()).toContain(messages.errors.OWN_TEST);
    expect(button(c.review.publish)).toBeUndefined();
    expect(button(c.review.return)).toBeUndefined();
});

it('lets an administrator publish their own test, not return it', async () => {
    vi.mocked(api.publishTest).mockResolvedValue({} as never);
    await open({
        id: 'author-1',
        permissions: [...reviewer.permissions, 'user:manage'],
    });
    expect(text()).not.toContain(messages.errors.OWN_TEST);
    expect(button(c.review.return)).toBeUndefined();
    await click(c.review.publish);
    expect(api.publishTest).toHaveBeenCalledWith('test-1', 's-2');
});

it('offers only what the account may do', async () => {
    const helper = { ...reviewer, permissions: ['content:review'] };
    await open(helper);
    expect(button(c.review.publish)).toBeUndefined();
    expect(button(c.review.return)).toBeDefined();
    read.mockResolvedValue({ ...draft(), status: 'PUBLISHED' });
    await open(helper);
    expect(button(c.review.archive)).toBeUndefined();
});

it.each([
    ['IN_REVIEW', c.review.return, 'requestChanges', ['s-2']],
    ['PUBLISHED', c.review.archive, 'archiveTest', []],
] as const)(
    'needs a reason of up to 1,000 characters: %s',
    async (status, label, call, submission) => {
        vi.mocked(api[call]).mockResolvedValue({} as never);
        read.mockResolvedValue({ ...draft(), status });
        await open();
        await click(label);
        const confirm = () =>
            [...document.querySelectorAll('[role=dialog] button')].find(
                (b) => b.textContent === label,
            ) as HTMLElement;
        const note = () => document.querySelector('textarea')!;
        await write(note(), '   ');
        await click(confirm());
        expect(text()).toContain(c.review.noteRequired);
        expect(note().maxLength).toBe(1000);
        await write(note(), 'x'.repeat(1001));
        await click(confirm());
        expect(api[call]).not.toHaveBeenCalled();
        await write(note(), ' Sửa câu 11 ');
        await click(confirm());
        expect(api[call]).toHaveBeenCalledWith(
            'test-1',
            ...submission,
            'Sửa câu 11',
        );
    },
);

const sendBack = async (note: string) => {
    await click(c.review.return);
    await write(document.querySelector('textarea')!, note);
    await click(
        [
            ...document.querySelectorAll<HTMLElement>('[role=dialog] button'),
        ].find((b) => b.textContent === c.review.return)!,
    );
    await settle();
};

it('says that the author withdrew the test, whatever the reviewer decides', async () => {
    const error = new ApiError(409, 'TEST_WITHDRAWN');
    vi.mocked(api.publishTest).mockRejectedValue(error);
    await open();
    await click(c.review.publish);
    expect(text()).toContain(c.review.withdrawn);
    expect(read).toHaveBeenCalledTimes(1);

    vi.mocked(api.requestChanges).mockRejectedValue(error);
    await screen.render(<TestReview key="2" id="test-1" />, reviewer);
    await sendBack('Sửa câu 11');
    expect(text()).toContain(c.review.withdrawn);
    expect(document.querySelector('[role=dialog]')).toBeNull();
});

it('does not send back a version that was not read, and keeps the reason', async () => {
    vi.mocked(api.requestChanges).mockRejectedValue(
        new ApiError(409, 'SUBMISSION_OUTDATED'),
    );
    await open();
    history.mockResolvedValue([step('s-1', 'SUBMIT'), step('s-3', 'SUBMIT')]);
    await sendBack('Sửa câu 11');
    expect(text()).toContain(c.review.changed);
    expect(document.querySelector('[role=dialog]')).toBeNull();
    await click(c.review.return);
    expect(document.querySelector('textarea')!.value).toBe('Sửa câu 11');
});

it('lets the author withdraw a test that waits, after asking', async () => {
    history.mockResolvedValue([step('s-1', 'SUBMIT'), step('w-1', 'WITHDRAW')]);
    vi.mocked(api.withdrawTest).mockResolvedValue({} as never);
    await screen.render(<MyTest id="test-1" />);
    expect(text()).toContain('Bạn rút lại');
    await click(c.mine.withdraw);
    expect(api.withdrawTest).not.toHaveBeenCalled();
    read.mockResolvedValue(draft());
    await click(
        [
            ...document.querySelectorAll<HTMLElement>(
                '[role=alertdialog] button',
            ),
        ].find((b) => b.textContent === c.mine.withdraw)!,
    );
    await settle();
    expect(vi.mocked(api.withdrawTest).mock.lastCall![0]).toBe('test-1');
    expect(button(c.editor.submit)).toBeDefined();
});

it('does not say whether a test it may not show exists', async () => {
    history.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await open();
    expect(text()).toContain(messages.status.notFoundTitle);
});

it('leaves the test when it went back to its author meanwhile', async () => {
    const gone = new ApiError(404, 'NOT_FOUND');
    vi.mocked(api.publishTest).mockRejectedValue(gone);
    await open();
    history.mockRejectedValue(gone);
    await click(c.review.publish);
    await settle();
    expect(text()).toContain(messages.status.notFoundTitle);
});

it('keeps the other tabs when nothing waits for a review', async () => {
    vi.mocked(api.listTests).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    await screen.render(<ReviewQueue />, reviewer);
    expect(vi.mocked(api.listTests).mock.lastCall).toEqual([
        'admin',
        expect.objectContaining({ status: 'IN_REVIEW' }),
    ]);
    expect(text()).toContain(c.review.empty);
    expect(button(c.status.PUBLISHED)).toBeDefined();
});

it('shows an author the submitted test without names of reviewers', async () => {
    history.mockResolvedValue([
        { ...step('s-1', 'SUBMIT'), actorName: null },
        { ...step('r-1', 'PUBLISH'), actorName: null },
    ]);
    read.mockResolvedValue({ ...draft(), status: 'PUBLISHED' });
    await screen.render(<MyTest id="test-1" />);
    expect(text()).toContain('Bạn gửi duyệt');
    expect(text()).toContain('Người duyệt xuất bản');
    expect(document.querySelector('textarea')).toBeNull();
    expect(button(c.revise)).toBeDefined();
});

it('opens a draft in the editor', async () => {
    await screen.render(<MyTest id="test-1" />);
    expect(button(c.editor.submit)).toBeUndefined();
    read.mockResolvedValue(draft());
    await screen.render(<MyTest id="test-2" />);
    expect(button(c.editor.submit)).toBeDefined();
});

const press = async (key: string) => {
    await act(
        async () =>
            void document.body.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true }),
            ),
    );
    await settle();
};

it('tells a package what was read, and goes on in it', async () => {
    const onRead = vi.fn();
    vi.mocked(api.publishTest).mockResolvedValue({} as never);
    await screen.render(
        <ReadingContext
            value={{
                back: { href: '/admin/intake/p-1', text: 'Về lô' },
                onward: '/admin/tests/test-2',
                bar: <p>Máy thấy</p>,
                onRead,
            }}
        >
            <TestReview id="test-1" />
        </ReadingContext>,
        reviewer,
    );
    expect(onRead.mock.calls).toEqual([['s-2']]);
    expect(text()).toContain('Máy thấy');
    expect(button('Về lô')!.getAttribute('href')).toBe('/admin/intake/p-1');
    // One key is not enough to publish.
    await press('p');
    expect(api.publishTest).not.toHaveBeenCalled();
    const asked = document.querySelector('[role=alertdialog]')!;
    await click(
        [...asked.querySelectorAll('button')].find(
            (one) => one.textContent === c.review.publish,
        )!,
    );
    expect(api.publishTest).toHaveBeenCalledWith('test-1', 's-2');
    expect(router.push).toHaveBeenCalledWith('/admin/tests/test-2');
});

it('returns with R in a package, and has no keys outside of one', async () => {
    await open();
    await press('r');
    await press('p');
    expect(document.querySelector('[role=dialog], [role=alertdialog]')).toBe(
        null,
    );
    await screen.render(
        <ReadingContext
            value={{
                back: { href: '/admin/intake/p-1', text: 'Về lô' },
                onward: '/admin/intake/p-1',
                bar: null,
                onRead: vi.fn(),
            }}
        >
            <TestReview id="test-2" />
        </ReadingContext>,
        reviewer,
    );
    await press('r');
    expect(document.querySelector('[role=dialog]')!.textContent).toContain(
        c.review.returnTitle,
    );
});
