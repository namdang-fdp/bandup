import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { ApiError } from '@/lib/api/errors';
import { planKey } from '@/lib/billing/use-my-plan';
import { testsKey } from './use-tests';

/** What AI does for one person in the background, one at a time, until a draft is there. */
type Work = { id: string; status: string };
type Options<Overview> = {
    key: string;
    list: () => Promise<Overview>;
    read: (id: string) => Promise<Work>;
    /** The status while AI works. */
    running: string;
};

/** The one that runs or failed last, also after a reload. One that is done stays until then. */
export function useAiWork<Overview extends { latest: Work | null }>({
    key,
    list,
    read,
    running,
}: Options<Overview>) {
    const queries = useQueryClient();
    const overview = useQuery({
        queryKey: [key, 'overview'],
        queryFn: list,
        // The server forgets one that is done, but this page has yet to say so.
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    const latest = overview.data?.latest;
    const runs = latest?.status === running;
    const watched = useQuery({
        queryKey: [key, 'one', latest?.id],
        queryFn: () => read(latest!.id),
        enabled: runs,
        refetchInterval: ({ state }) =>
            (state.data?.status ?? running) === running && 3000,
    });
    const current = ((runs && watched.data) ||
        latest ||
        null) as Overview['latest'];
    const ended = runs && current?.status !== running;
    useEffect(() => {
        if (!ended) return;
        // There is a new draft, or a use of the plan has come back.
        void queries.invalidateQueries({ queryKey: [testsKey] });
        void queries.invalidateQueries({ queryKey: planKey });
    }, [ended, queries]);
    return { overview, current, offline: runs && watched.isError };
}

/** Started or ended in another tab meanwhile, when the server answers with one of these codes. */
export function useStaleWork(key: string, ...codes: string[]) {
    const queries = useQueryClient();
    return (error: unknown) => {
        if (
            error instanceof ApiError &&
            (error.status === 404 ||
                ['AI_WORK_RUNNING', ...codes].includes(error.code))
        )
            void queries.invalidateQueries({ queryKey: [key, 'overview'] });
    };
}
