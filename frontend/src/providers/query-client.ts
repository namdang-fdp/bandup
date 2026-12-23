import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';

export const sessionKey = ['session'];

const isUnreachable = (error: unknown) =>
    error instanceof ApiError && (error.status ?? 502) >= 502;

export function makeQueryClient(): QueryClient {
    // A 401 means the session ended: forget what it loaded.
    const onError = (error: unknown) => {
        if (!(error instanceof ApiError) || error.status !== 401) return;
        client.setQueryData(sessionKey, null);
        // shortcut: clears every query, let public ones opt out once a public page loads data.
        for (const query of client.getQueryCache().getAll()) {
            if (query.queryKey[0] === sessionKey[0]) continue;
            // Removing a query that is on screen would fetch it again and loop.
            query.setState({ data: undefined, error, status: 'error' });
        }
    };
    const client = new QueryClient({
        queryCache: new QueryCache({ onError }),
        mutationCache: new MutationCache({
            onError: (error, _variables, _result, mutation) => {
                // The auth service also answers 401 for a wrong password or code.
                if (!mutation.meta?.keepsSession) onError(error);
            },
        }),
        defaultOptions: {
            queries: {
                retry: (failures, error) =>
                    failures < 2 && isUnreachable(error),
            },
        },
    });
    return client;
}
