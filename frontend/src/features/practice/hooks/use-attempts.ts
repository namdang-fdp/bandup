import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
    getAttempt,
    getPaper,
    getResult,
    getTest,
    listAttempts,
    listTests,
    startAttempt,
    type AttemptFilter,
    type TestFilter,
} from '../api/attempts';

export const attemptKey = (id: string) => ['practice', 'attempt', id];
export const attemptsKey = ['practice', 'attempts'];
export const resultKey = (id: string) => ['practice', 'result', id];

export const useTests = (filter: TestFilter) =>
    useQuery({
        queryKey: ['practice', 'tests', filter],
        queryFn: () => listTests(filter),
        placeholderData: keepPreviousData,
    });

export const useTest = (id: string) =>
    useQuery({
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

export const useResult = (id: string) =>
    useQuery({ queryKey: resultKey(id), queryFn: () => getResult(id) });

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
