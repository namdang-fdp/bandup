// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Pager, SearchBar, useListFilters } from '@/components/list-filters';
import messages from '../../../messages/vi.json';
import { click, setup, write } from '../render';

vi.mock('next/navigation', () => import('../navigation'));

let clear: ReturnType<typeof useListFilters>['clear'];
function List() {
    const filters = useListFilters();
    // eslint-disable-next-line react-hooks/globals -- the test drives the hook from outside
    clear = filters.clear;
    return (
        <>
            <SearchBar filters={filters} exam="VSTEP" />
            <button onClick={() => filters.filter({ exam: 'IELTS' })}>
                ielts
            </button>
            <button onClick={() => filters.clear()}>clear</button>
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

it('can clear down to something else than nothing', async () => {
    await act(async () => clear({ exam: 'ALL' }));
    expect(query()).toEqual({ exam: 'ALL' });
});

it('walks the pages', async () => {
    expect(document.body.textContent).toContain('2 / 3');
    await click(messages.content.list.next);
    expect(query().page).toBe('3');
    await click(messages.content.list.previous);
    await click(messages.content.list.previous);
    expect(query().page).toBe('1');
});
