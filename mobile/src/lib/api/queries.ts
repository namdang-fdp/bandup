import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../../../../frontend/src/lib/api/errors';
import { signedIn } from './client';

const isUnreachable = (error: unknown) =>
    error instanceof ApiError && (error.status ?? 502) >= 502;

export const queries = new QueryClient({
    defaultOptions: {
        queries: {
            retry: (failures, error) => failures < 2 && isUnreachable(error),
            // Failing at once shows the offline message. Waiting for a network would show nothing.
            networkMode: 'always',
        },
        mutations: { networkMode: 'always' },
    },
});

// Nothing of one account may show to the next.
signedIn.subscribe(() => queries.clear());
