import { beforeEach, expect, it, vi } from 'vitest';
import Page from '@/app/(public)/purchase-policy/page';
import { isSelling, showsPolicy } from '@/lib/billing/server';
import { readSessionCookie } from '@/lib/auth/session';

vi.mock('@/lib/auth/session', () => ({
    readSessionCookie: vi.fn(),
    hasSessionCookie: vi.fn(),
}));

const fetched = vi.fn();
const answer = (data: unknown[], status = 200) =>
    Promise.resolve(Response.json({ data }, { status }));
const signedIn = () =>
    vi
        .mocked(readSessionCookie)
        .mockResolvedValue({ name: 'bandup.session_token', value: 's' });
beforeEach(() => {
    fetched.mockReset();
    vi.stubGlobal('fetch', fetched);
    vi.mocked(readSessionCookie).mockResolvedValue(undefined);
});

it('asks as a visitor without a cookie and keeps the answer a minute', async () => {
    fetched.mockReturnValue(answer([{}]));
    expect(await isSelling()).toBe(true);
    expect(fetched.mock.calls[0][1]).toMatchObject({
        next: { revalidate: 60 },
    });
    expect(fetched.mock.calls[0][1].headers).toBeUndefined();
});

it('asks as the session without keeping the answer', async () => {
    signedIn();
    fetched.mockReturnValue(answer([{}]));
    await isSelling();
    expect(fetched.mock.calls[0][1]).toMatchObject({
        cache: 'no-store',
        headers: { cookie: 'bandup.session_token=s' },
    });
});

it('asks again as a visitor when the session has ended', async () => {
    signedIn();
    fetched
        .mockReturnValueOnce(answer([], 401))
        .mockReturnValueOnce(answer([{}]));
    expect(await isSelling()).toBe(true);
});

it('sells nothing while Spring does not answer', async () => {
    fetched.mockRejectedValue(new Error('down'));
    expect(await isSelling()).toBe(false);
});

it('keeps the policy for whoever has an order', async () => {
    signedIn();
    fetched.mockReturnValueOnce(answer([])).mockReturnValueOnce(answer([{}]));
    expect(await showsPolicy()).toBe(true);
});

it('has no policy page while nothing is sold', async () => {
    fetched.mockReturnValue(answer([]));
    await expect(Page()).rejects.toMatchObject({
        digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
    });
});
