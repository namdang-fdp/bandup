// @vitest-environment jsdom
import { AxiosError, CanceledError, type AxiosAdapter } from 'axios';
import { beforeEach, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api/client';

const adapter = vi.fn<AxiosAdapter>();
const calls = () =>
    adapter.mock.calls.map(([config]) => `${config.method} ${config.url}`);

beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=; max-age=0; path=/';
    adapter.mockReset().mockImplementation(async (config) => ({
        config,
        data: {},
        headers: {},
        status: 200,
        statusText: 'OK',
    }));
    apiClient.defaults.adapter = adapter;
});

it('fetches a CSRF cookie before a write that has none', async () => {
    await apiClient.put('/profile', {});
    expect(calls()).toEqual(['get /auth/me', 'put /profile']);
});

it('still sends the write when fetching the cookie fails', async () => {
    adapter.mockRejectedValueOnce(new AxiosError('offline'));
    await apiClient.put('/profile', {});
    expect(calls()).toEqual(['get /auth/me', 'put /profile']);
});

it('sends reads and writes with a cookie directly', async () => {
    await apiClient.get('/profile');
    document.cookie = 'XSRF-TOKEN=t; path=/';
    await apiClient.put('/profile', {});
    expect(calls()).toEqual(['get /profile', 'put /profile']);
});

const refuse =
    (meanwhile?: () => void): AxiosAdapter =>
    async (config) => {
        meanwhile?.();
        throw new AxiosError('x', 'ERR_BAD_REQUEST', config, null, {
            config,
            data: {},
            headers: {},
            status: 403,
            statusText: '',
        });
    };

it('sends a write again when its CSRF cookie was replaced on the way', async () => {
    document.cookie = 'XSRF-TOKEN=old; path=/';
    adapter.mockImplementationOnce(
        refuse(() => (document.cookie = 'XSRF-TOKEN=new; path=/')),
    );
    await apiClient.put('/profile', { a: 1 });
    expect(calls()).toEqual(['put /profile', 'put /profile']);
    expect(adapter.mock.calls[1]![0].data).toBe('{"a":1}');
});

it('does not repeat a write that is really forbidden', async () => {
    document.cookie = 'XSRF-TOKEN=t; path=/';
    adapter.mockImplementation(refuse());
    await expect(apiClient.put('/profile', {})).rejects.toMatchObject({
        status: 403,
    });
    expect(calls()).toEqual(['put /profile']);
});

it('repeats a refused write once at most', async () => {
    let n = 0;
    document.cookie = 'XSRF-TOKEN=0; path=/';
    adapter.mockImplementation(
        refuse(() => (document.cookie = `XSRF-TOKEN=${++n}; path=/`)),
    );
    await expect(apiClient.put('/profile', {})).rejects.toMatchObject({
        status: 403,
    });
    expect(calls()).toHaveLength(2);
});

it('turns HTTP and network failures into ApiError', async () => {
    adapter.mockImplementationOnce(async (config) => {
        throw new AxiosError('x', 'ERR_BAD_REQUEST', config, null, {
            config,
            data: {},
            headers: { 'x-retry-after': '5' },
            status: 429,
            statusText: '',
        });
    });
    await expect(apiClient.get('/profile')).rejects.toMatchObject({
        name: 'ApiError',
        code: 'RATE_LIMITED',
        retryAfter: 5,
    });
    adapter.mockRejectedValueOnce(new AxiosError('offline'));
    await expect(apiClient.get('/profile')).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        status: null,
    });
});

it('leaves a cancelled request alone', async () => {
    adapter.mockRejectedValueOnce(new CanceledError());
    await expect(apiClient.get('/profile')).rejects.toBeInstanceOf(
        CanceledError,
    );
});
