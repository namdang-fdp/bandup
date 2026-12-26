// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/tests';
import { MyTests } from '@/features/content/components/my-tests';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text, write } from '../../render';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', async () => {
    const { useSyncExternalStore } = await import('react');
    const listeners = new Set<() => void>();
    router.replace.mockImplementation((href: string) => {
        history.replaceState(null, '', href);
        listeners.forEach((listener) => listener());
    });
    return {
        usePathname: () => '/my/tests',
        useRouter: () => router,
        useSearchParams: () =>
            new URLSearchParams(
                useSyncExternalStore(
                    (listener) => {
                        listeners.add(listener);
                        return () => listeners.delete(listener);
                    },
                    () => location.search,
                ),
            ),
    };
});
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/content/api/tests');

const test = (changes: Partial<api.ManagedTest> = {}): api.ManagedTest => ({
    id: 't-1',
    examCode: 'VSTEP',
    kind: 'SKILL',
    title: 'Ga tàu',
    status: 'DRAFT',
    sourceType: 'COMMUNITY',
    derivedFromTestId: null,
    skills: ['LISTENING'],
    createdBy: 'author-1',
    createdByName: 'An',
    lastReview: null,
    createdAt: '2026-12-01T03:00:00Z',
    publishedAt: null,
    coverUrl: null,
    ...changes,
});
const answer = (...tests: api.ManagedTest[]) =>
    vi
        .mocked(api.listTests)
        .mockResolvedValue({ data: tests, meta: { total: tests.length } });

const screen = setup();
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.useRealTimers());
const search = () => new URLSearchParams(location.search);

it('shows why a test came back, as plain text', async () => {
    answer(
        test({
            lastReview: {
                action: 'REQUEST_CHANGES',
                note: 'Câu <b>3</b> sai',
                createdAt: '2026-12-02T03:00:00Z',
            },
        }),
    );
    await screen.render(<MyTests />);
    expect(text()).toContain('Cần sửa');
    expect(text()).toContain('Câu <b>3</b> sai');
    expect(button('Sửa tiếp')!.getAttribute('href')).toBe('/my/tests/t-1');
});

it('searches 300 ms after the last key and starts at the first page', async () => {
    history.replaceState(null, '', '/my/tests?page=2&status=DRAFT');
    answer(test());
    await screen.render(<MyTests />);
    vi.useFakeTimers();
    const input =
        document.querySelector<HTMLInputElement>('input[type=search]')!;
    await write(input, 'ga');
    await act(async () => vi.advanceTimersByTime(299));
    expect(search().get('title')).toBeNull();
    await act(async () => vi.advanceTimersByTime(1));
    expect(Object.fromEntries(search())).toEqual({
        status: 'DRAFT',
        title: 'ga',
    });
    expect(api.listTests).toHaveBeenLastCalledWith(
        'my',
        expect.objectContaining({ title: 'ga', page: 0 }),
    );
});

it('ignores filters it does not know', async () => {
    history.replaceState(null, '', '/my/tests?status=NOPE&exam=TOEFL&page=x');
    answer(test());
    await screen.render(<MyTests />);
    expect(api.listTests).toHaveBeenCalledWith('my', {
        page: 0,
        size: 20,
        title: undefined,
    });
});

it('tells an empty search from having no tests', async () => {
    history.replaceState(null, '', '/my/tests?title=zzz');
    answer();
    await screen.render(<MyTests />);
    expect(text()).toContain(messages.content.list.noMatch);
    await click(messages.content.list.clear);
    expect(location.search).toBe('');
    expect(text()).toContain(messages.content.mine.emptyTitle);
    expect(
        [...document.querySelectorAll('a')].filter(
            (a) => a.getAttribute('href') === '/my/tests/new',
        ),
    ).toHaveLength(1);
});

it('deletes only after a second yes', async () => {
    answer(test());
    vi.mocked(api.deleteTest).mockResolvedValue({} as never);
    await screen.render(<MyTests />);
    await click('Thao tác với đề Ga tàu');
    await click(messages.content.mine.delete);
    expect(api.deleteTest).not.toHaveBeenCalled();
    const dialog = document.querySelector('[role=alertdialog]')!;
    expect(dialog.textContent).toContain('Ga tàu');
    await click(
        [...dialog.querySelectorAll('button')].find((b) =>
            b.textContent!.includes(messages.content.mine.delete),
        )!,
    );
    expect(vi.mocked(api.deleteTest).mock.calls[0][0]).toBe('t-1');
    await settle();
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
});

it('opens the new version, or says there are too many drafts', async () => {
    answer(test({ status: 'PUBLISHED', publishedAt: '2026-12-03T03:00:00Z' }));
    vi.mocked(api.reviseTest).mockRejectedValueOnce(
        new ApiError(409, 'TOO_MANY_DRAFTS'),
    );
    await screen.render(<MyTests />);
    await click('Thao tác với đề Ga tàu');
    await click(messages.content.revise);
    expect(toast.error).toHaveBeenCalledWith(
        expect.any(String),
        messages.errors.TOO_MANY_DRAFTS,
    );
    vi.mocked(api.reviseTest).mockResolvedValue({ id: 't-2' } as never);
    await click('Thao tác với đề Ga tàu');
    await click(messages.content.revise);
    expect(router.push).toHaveBeenCalledWith('/my/tests/t-2');
});

it('offers another try when the list cannot load', async () => {
    vi.mocked(api.listTests).mockRejectedValue(
        new ApiError(503, 'SERVICE_UNAVAILABLE'),
    );
    await screen.render(<MyTests />);
    expect(text()).toContain(messages.errors.SERVICE_UNAVAILABLE);
    answer(test());
    await click(messages.content.retry);
    expect(text()).toContain('Ga tàu');
});
