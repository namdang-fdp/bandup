import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import {
    confirmConfidence,
    getAnalysis,
    getProgress,
    reportScores,
    type ProgressFilter,
} from '../api/analytics';

const analysisKey = (id: string) => ['analytics', 'attempt', id];
const progressKey = ['analytics', 'progress'];
/** Old attempts wait for an hourly job, so asking forever makes no sense. */
const maxAsks = 5;

export const useAnalysis = (id: string) =>
    useQuery({
        queryKey: analysisKey(id),
        queryFn: () => getAnalysis(id),
        // Extra to the page it is on, which says at once that it is missing.
        retry: false,
        refetchInterval: ({ state }) =>
            state.data?.status === 'PENDING' && state.dataUpdateCount < maxAsks
                ? 2000
                : false,
    });

/** The guesses about an attempt that was just submitted, once everything about it was sent. */
export const useFreshAnalysis = (id: string, sent: () => Promise<boolean>) =>
    useQuery({
        queryKey: [...analysisKey(id), 'fresh'],
        queryFn: async () => {
            // Half of the story would make a wavering learner look sure.
            if (!(await sent())) throw new Error('Not sent');
            return getAnalysis(id);
        },
        retry: false,
        // The answers of the learner are not to change under their hands.
        staleTime: Infinity,
        refetchInterval: ({ state }) =>
            state.data?.status === 'PENDING' ? 300 : false,
    });

export function useConfirm(id: string) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: (body: Parameters<typeof confirmConfidence>[1]) =>
            confirmConfidence(id, body),
        // Offline it has to say so, instead of waiting without a word.
        networkMode: 'always',
        onSuccess: (analysis) => {
            queries.setQueryData(analysisKey(id), analysis);
            void queries.invalidateQueries({ queryKey: progressKey });
        },
    });
}

export const useProgress = (filter: ProgressFilter) =>
    useQuery({
        queryKey: [...progressKey, filter],
        queryFn: () => getProgress(filter),
        placeholderData: keepPreviousData,
    });

export function useReportScores() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: reportScores,
        onSuccess: () =>
            void queries.invalidateQueries({ queryKey: progressKey }),
    });
}
