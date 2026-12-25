import { afterEach, expect, it, vi } from 'vitest';
import {
    getAttempt,
    listAttempts,
    serverNow,
} from '@/features/practice/api/attempts';
import { apiClient } from '@/lib/api/client';
import { attempt } from './fixtures';

const answer = (headers: Record<string, string>, data: unknown = attempt()) =>
    (apiClient.defaults.adapter = async (config) => ({
        config,
        data: { data, meta: { total: 1 } },
        headers,
        status: 200,
        statusText: 'OK',
    }));
afterEach(() => vi.useRealTimers());

it('follows the clock of the server', async () => {
    answer({ date: new Date(Date.now() - 5 * 60_000).toUTCString() });
    await expect(getAttempt('a-1')).resolves.toEqual(attempt());
    const behind = Date.now() - serverNow();
    // The header has whole seconds.
    expect(Math.abs(behind - 5 * 60_000)).toBeLessThan(1_100);
});

it('trusts this machine when there is no Date header', async () => {
    answer({});
    await getAttempt('a-1');
    vi.useFakeTimers({ now: 1_000_000 });
    expect(serverNow()).toBe(1_000_000);
});

it('gives a page of a list with its total', async () => {
    answer({}, []);
    await expect(listAttempts({ page: 0 })).resolves.toEqual({
        data: [],
        meta: { total: 1 },
    });
});

it('repeats the name of a filter with several values, as Spring reads it', async () => {
    let asked = '';
    apiClient.defaults.adapter = async (config) => {
        asked = apiClient.getUri(config);
        return {
            config,
            data: { data: [], meta: { total: 0 } },
            headers: {},
            status: 200,
            statusText: 'OK',
        };
    };
    await listAttempts({ status: ['SUBMITTED', 'GRADED'], size: 1 });
    expect(asked).toMatch(/\?status=SUBMITTED&status=GRADED&size=1$/);
});
