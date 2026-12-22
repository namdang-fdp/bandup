'use client';
import {
    isServer,
    QueryClientProvider,
    type QueryClient,
} from '@tanstack/react-query';
import { makeQueryClient } from '@/lib/query-client';

let browserQueryClient: QueryClient | undefined = undefined;
function getQueryClient() {
    if (isServer) {
        return makeQueryClient();
    } else {
        if (!browserQueryClient) browserQueryClient = makeQueryClient();
        return browserQueryClient;
    }
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
    const queryClient = getQueryClient();

    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}
