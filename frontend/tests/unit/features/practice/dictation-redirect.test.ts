import { expect, it, vi } from 'vitest';
import Page from '@/app/(identity)/(workspace)/(menu)/dictation/page';

const redirect = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ redirect }));

it.each([
    [{}, '/listening'],
    // The clip's page still links back to /dictation with the filters of the library.
    [{ topic: 'IDIOM', page: '2' }, '/listening?topic=IDIOM&page=2'],
    [
        { a: ['1', '2'], title: 'ga & tàu' },
        '/listening?a=1&a=2&title=ga+%26+t%C3%A0u',
    ],
])('sends the old address with %o to %s', async (query, address) => {
    await Page({ searchParams: Promise.resolve(query) });
    expect(redirect).toHaveBeenLastCalledWith(address);
});
