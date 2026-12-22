// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { auth, consumeResetToken, social } from '@/features/identity/api/auth';

afterEach(() => vi.unstubAllGlobals());
it('removes the reset proof without adding a history entry', () => {
    history.replaceState({ key: 1 }, '', '/reset-password#sample');
    const length = history.length;
    expect(consumeResetToken()).toBe('sample');
    expect(location.hash).toBe('');
    expect(history.state).toEqual({ key: 1 });
    expect(history.length).toBe(length);
    expect(consumeResetToken()).toBe('');
});
it('uses same-origin JSON and preserves the pending 2FA response', async () => {
    const request = vi
        .fn()
        .mockResolvedValue(Response.json({ twoFactorRequired: true }));
    vi.stubGlobal('fetch', request);
    await expect(
        auth('sign-in/email', { email: 'demo@example.test' }),
    ).resolves.toEqual({ twoFactorRequired: true });
    expect(request).toHaveBeenCalledWith(
        '/api/auth/sign-in/email',
        expect.objectContaining({
            method: 'POST',
            body: '{"email":"demo@example.test"}',
        }),
    );
    expect(localStorage.length).toBe(0);
});
it('reports a retry delay without replaying the request', async () => {
    const request = vi
        .fn()
        .mockResolvedValue(
            Response.json(
                {},
                { status: 429, headers: { 'X-Retry-After': '12' } },
            ),
        );
    vi.stubGlobal('fetch', request);
    await expect(auth('manage/password')).rejects.toMatchObject({
        status: 429,
        retryAfter: 12,
    });
    expect(request).toHaveBeenCalledTimes(1);
});
it('rejects missing provider destinations', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({})));
    await expect(social('Google')).rejects.toMatchObject({ status: 400 });
});
