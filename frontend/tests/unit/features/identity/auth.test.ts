// @vitest-environment jsdom
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
    changePassword,
    continueWith,
    signIn,
} from '@/features/identity/api/auth';
import { consumeResetToken } from '@/features/identity/utils/reset-token';
import { authClient } from '@/lib/api/client';

const original = authClient.defaults.adapter;
let requests: InternalAxiosRequestConfig[];
let answer: { status?: number; data?: object; headers?: object };

beforeEach(() => {
    requests = [];
    answer = {};
    authClient.defaults.adapter = async (config) => {
        requests.push(config);
        const { status = 200, data = {}, headers = {} } = answer;
        const response = { config, status, data, headers, statusText: '' };
        if (status >= 400)
            throw new AxiosError(
                'x',
                undefined,
                config,
                null,
                response as never,
            );
        return response as never;
    };
});
afterEach(() => {
    authClient.defaults.adapter = original;
});

it('removes the reset proof without adding a history entry', () => {
    history.replaceState({ key: 1 }, '', '/reset-password#sample');
    const length = history.length;
    expect(consumeResetToken()).toBe('sample');
    expect(location.hash).toBe('');
    expect(history.state).toEqual({ key: 1 });
    expect(history.length).toBe(length);
    expect(consumeResetToken()).toBe('');
});
it('posts to this origin and preserves the pending 2FA response', async () => {
    answer = { data: { twoFactorRequired: true } };
    await expect(
        signIn({ email: 'demo@example.test', password: 'x' }),
    ).resolves.toEqual({ twoFactorRequired: true });
    expect(requests).toHaveLength(1);
    expect(authClient.getUri(requests[0])).toBe('/api/auth/sign-in/email');
    expect(requests[0].method).toBe('post');
    expect(localStorage.length).toBe(0);
});
it('reports a retry delay without replaying the request', async () => {
    answer = { status: 429, headers: { 'x-retry-after': '12' } };
    await expect(changePassword({ newPassword: 'x' })).rejects.toMatchObject({
        status: 429,
        retryAfter: 12,
    });
    expect(requests).toHaveLength(1);
});
it.each([{}, { url: 'http://example.test' }])(
    'rejects a missing or insecure provider destination',
    async (data) => {
        answer = { data };
        await expect(continueWith('google')).rejects.toMatchObject({
            status: 400,
        });
    },
);
