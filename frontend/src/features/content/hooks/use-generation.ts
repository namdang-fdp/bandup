import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    deleteGeneration,
    getGeneration,
    getGenerations,
    retryGeneration,
    startGeneration,
    type Generation,
    type GenerationOverview,
} from '../api/generations';
import { useAiWork, useStaleWork } from './use-ai-work';

const key = 'generation';

/** The test that AI writes now or could not write last. */
export const useGeneration = () =>
    useAiWork<GenerationOverview>({
        key,
        list: getGenerations,
        read: getGeneration,
        running: 'RUNNING',
    });

export function useGenerationActions() {
    const queries = useQueryClient();
    const show = (latest: Generation | null, used = 0) =>
        queries.setQueryData<GenerationOverview>(
            [key, 'overview'],
            (known) =>
                known && {
                    ...known,
                    latest,
                    left: known.left && known.left - used,
                },
        );
    const settled = {
        networkMode: 'always' as const,
        onError: useStaleWork(
            key,
            'GENERATION_NOT_FAILED',
            'GENERATIONS_USED_UP',
        ),
    };
    const start = useMutation({
        ...settled,
        mutationFn: startGeneration,
        onSuccess: (latest) => show(latest, 1),
    });
    const retry = useMutation({
        ...settled,
        mutationFn: retryGeneration,
        onSuccess: (latest) => show(latest, 1),
    });
    const forget = useMutation({
        ...settled,
        mutationFn: deleteGeneration,
        onSuccess: () => show(null),
    });
    return { start, retry, forget, dismiss: () => show(null) };
}
