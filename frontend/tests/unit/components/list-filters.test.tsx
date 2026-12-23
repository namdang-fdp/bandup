// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Pager, SearchBar, useListFilters } from '@/components/list-filters';
import messages from '../../../messages/vi.json';
import { click, setup, write } from '../features/content/render';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', async () => {
    const { useSyncExternalStore } = await import('react');
    const listeners = new Set<() => void>();
    router.replace.mockImplementation((href: string) => {
        history.replaceState(null, '', href);
        listeners.forEach((listener) => listener());
    });
    return {
        usePathname: () => '/practice',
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

function List() {
    const filters = useListFilters();
    return (
        <>
            <SearchBar filters={filters} exam="VSTEP" allExams />
            <button onClick={() => filters.filter({ exam: 'IELTS' })}>
                ielts
            </button>
            <button onClick={filters.clear}>clear</button>
            <Pager filters={filters} total={45} size={20} />
        </>
    );
}

const screen = setup();
const query = () => Object.fromEntries(new URLSearchParams(location.search));
const input = () =>
    document.querySelector<HTMLInputElement>('input[type=search]')!;
const wait = (ms: number) => act(async () => vi.advanceTimersByTime(ms));

beforeEach(async () => {
    history.replaceState(null, '', '/practice?page=2&skill=READING');
    await screen.render(<List />);
    vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

it('searches 300 ms after the last key and starts at the first page', async () => {
    await write(input(), ' ga ');
    await wait(299);
    expect(query()).toEqual({ page: '2', skill: 'READING' });
    await wait(1);
    expect(query()).toEqual({ skill: 'READING', title: 'ga' });
});

it('keeps a filter that changed while a search was waiting', async () => {
    await write(input(), 'ga');
    await click('ielts');
    await wait(300);
    expect(query()).toEqual({
        skill: 'READING',
        exam: 'IELTS',
        title: 'ga',
    });
});

it('clears everything, also a search still waiting', async () => {
    await write(input(), 'ga');
    await click('clear');
    await wait(300);
    expect(location.search).toBe('');
    expect(input().value).toBe('');
});

it('walks the pages', async () => {
    expect(document.body.textContent).toContain('2 / 3');
    await click(messages.content.list.next);
    expect(query().page).toBe('3');
    await click(messages.content.list.previous);
    await click(messages.content.list.previous);
    expect(query().page).toBe('1');
});
