import { QueryObserver } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { toApiError } from '@/lib/api/errors';
import { makeQueryClient, sessionKey } from '@/providers/query-client';

function client() {
    const queries = makeQueryClient();
    queries.setDefaultOptions({
        queries: { ...queries.getDefaultOptions().queries, retryDelay: 0 },
    });
    return queries;
}

it.each([
    [401, 1],
    [403, 1],
    [429, 1],
    [500, 1],
    [502, 3],
    [503, 3],
    [null, 3],
])('status %s is requested %i time(s)', async (status, times) => {
    const queryFn = vi.fn().mockRejectedValue(toApiError(status));
    const query = new QueryObserver(client(), { queryKey: ['x'], queryFn });
    const stop = query.subscribe(() => {});
    await vi.waitFor(() =>
        expect(query.getCurrentResult().status).toBe('error'),
    );
    stop();
    expect(queryFn).toHaveBeenCalledTimes(times);
});

it('never repeats a write', async () => {
    const mutationFn = vi.fn().mockRejectedValue(toApiError(503));
    const queries = client();
    await queries
        .getMutationCache()
        .build(queries, { mutationFn })
        .execute(undefined)
        .catch(() => {});
    expect(mutationFn).toHaveBeenCalledTimes(1);
});

it.each(['query', 'mutation'])(
    'drops personal data once when a %s says the session ended',
    async (kind) => {
        const queries = client();
        queries.setQueryData(sessionKey, { id: '1' });
        const queryFn = vi.fn().mockResolvedValue('secret');
        const profile = new QueryObserver<string>(queries, {
            queryKey: ['profile'],
            queryFn,
        });
        const stop = profile.subscribe(() => {});
        await vi.waitFor(() =>
            expect(profile.getCurrentResult().data).toBe('secret'),
        );

        const fail = () => Promise.reject(toApiError(401));
        if (kind === 'query') {
            queryFn.mockImplementation(fail);
            await profile.refetch();
        } else {
            await queries
                .getMutationCache()
                .build(queries, { mutationFn: fail })
                .execute(undefined)
                .catch(() => {});
        }
        const calls = queryFn.mock.calls.length;
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(queries.getQueryData(sessionKey)).toBeNull();
        expect(profile.getCurrentResult().data).toBeUndefined();
        expect(queryFn).toHaveBeenCalledTimes(calls);
        stop();
    },
);

it('keeps the data on 403', async () => {
    const queries = client();
    queries.setQueryData(sessionKey, { id: '1' });
    await queries
        .fetchQuery({
            queryKey: ['x'],
            queryFn: () => Promise.reject(toApiError(403)),
        })
        .catch(() => {});
    expect(queries.getQueryData(sessionKey)).toEqual({ id: '1' });
});
