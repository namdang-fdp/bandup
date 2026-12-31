import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { planKey } from '@/lib/billing/use-my-plan';
import {
    getAttempt,
    getPaper,
    getResult,
    getTest,
    listAttempts,
    listParts,
    listTakenParts,
    listTests,
    serverNow,
    startAttempt,
    type AttemptFilter,
    type TestFilter,
} from '../api/attempts';
import { essaysOf, pollAfter, stateOf } from '../utils/gradings';

export const attemptKey = (id: string) => ['practice', 'attempt', id];
export const attemptsKey = ['practice', 'attempts'];
export const partsKey = ['practice', 'parts'];
export const resultKey = (id: string) => ['practice', 'result', id];

export const useTests = (filter: TestFilter) =>
    useQuery({
        queryKey: ['practice', 'tests', filter],
        queryFn: () => listTests(filter),
        placeholderData: keepPreviousData,
    });

export const useParts = (examCode: 'IELTS' | 'VSTEP') =>
    useQuery({
        queryKey: [...partsKey, examCode],
        queryFn: () => listParts(examCode),
    });

/** Under the attempts, so handing one in reads it again. */
export const useTakenParts = () =>
    useQuery({
        queryKey: [...attemptsKey, 'parts'],
        queryFn: listTakenParts,
    });

export const useTest = (id: string, enabled = true) =>
    useQuery({
        enabled,
        queryKey: ['practice', 'test', id],
        queryFn: () => getTest(id),
    });

export const useAttempts = (filter: AttemptFilter) =>
    useQuery({
        queryKey: [...attemptsKey, filter],
        queryFn: () => listAttempts(filter),
        placeholderData: keepPreviousData,
    });

export const useAttempt = (id: string) =>
    useQuery({ queryKey: attemptKey(id), queryFn: () => getAttempt(id) });

/** Asked for once: every call gives new media links, which would stop what is playing. */
export const usePaper = (id: string) =>
    useQuery({
        queryKey: ['practice', 'paper', id],
        queryFn: () => getPaper(id),
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

/** Asks again while AI is grading, as long as the page is open and in sight. */
export function useResult(id: string) {
    const queries = useQueryClient();
    const query = useQuery({
        queryKey: resultKey(id),
        queryFn: () => getResult(id),
        refetchInterval: ({ state }) => pollAfter(state.data, serverNow()),
    });
    const waiting = query.data
        ? essaysOf(query.data).filter((essay) => stateOf(essay) === 'waiting')
              .length
        : 0;
    const before = useRef(waiting);
    useEffect(() => {
        const ended = waiting < before.current;
        before.current = waiting;
        if (!ended) return;
        const readPlan = () =>
            void queries.invalidateQueries({ queryKey: planKey });
        readPlan();
        void queries.invalidateQueries({ queryKey: attemptsKey });
        // A failed grading gives its use back a moment after it says so.
        const later = setTimeout(readPlan, 3_000);
        return () => clearTimeout(later);
    }, [waiting, queries]);
    return query;
}

/** Starts an attempt and opens it. */
export function useStart() {
    const queries = useQueryClient();
    const router = useRouter();
    return useMutation({
        mutationFn: startAttempt,
        onSuccess: (attempt) => {
            queries.setQueryData(attemptKey(attempt.id), attempt);
            void queries.invalidateQueries({ queryKey: attemptsKey });
            router.push(`/attempts/${attempt.id}`);
        },
    });
}
