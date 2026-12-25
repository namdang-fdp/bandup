import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { choosePaper, getPlacement, startPlacement } from '../api/attempts';
import { attemptKey, attemptsKey } from './use-attempts';

/** Below the attempts, so that starting, submitting or giving one up refreshes it. */
const placementKey = [...attemptsKey, 'placement'];

export const usePlacement = () =>
    useQuery({ queryKey: placementKey, queryFn: getPlacement });

/** Opens the short test of a skill, a new one or the one that was left. */
export function useStartPlacement() {
    const queries = useQueryClient();
    const router = useRouter();
    return useMutation({
        mutationFn: startPlacement,
        onSuccess: (attempt) => {
            queries.setQueryData(attemptKey(attempt.id), attempt);
            void queries.invalidateQueries({ queryKey: attemptsKey });
            router.push(`/attempts/${attempt.id}`);
        },
        // What the page showed is no longer so.
        onError: () =>
            void queries.invalidateQueries({ queryKey: placementKey }),
    });
}

export function useChoosePaper() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: choosePaper,
        onSuccess: () => queries.invalidateQueries({ queryKey: placementKey }),
    });
}
