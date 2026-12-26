import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { featuresKey } from '@/lib/rooms/use-room-features';
import * as api from '../api/plans';
import { roomKeys } from './keys';
import { useToast } from './use-toast';

export const usePlans = (roomId: string) =>
    useQuery({
        queryKey: roomKeys.plans(roomId),
        queryFn: () => api.getPlans(roomId),
    });

export const useScores = (roomId: string, planId: string) =>
    useQuery({
        queryKey: roomKeys.scores(roomId, planId),
        queryFn: () => api.getScores(roomId, planId),
    });

/** The own attempt that may be shown. Looked for again when the learner comes back from the test. */
export const useSharable = (roomId: string, plan: api.Plan) =>
    useQuery({
        queryKey: roomKeys.attempt(roomId, plan.id, plan.boardSince ?? ''),
        queryFn: () => api.findAttempt(plan.test!.id, plan.boardSince!),
        enabled: Boolean(plan.test && plan.boardSince),
        refetchOnWindowFocus: 'always',
        refetchOnMount: 'always',
    });

export const useTestSearch = (title: string) =>
    useQuery({
        queryKey: ['rooms', 'tests', title],
        queryFn: () => api.findTests(title),
        placeholderData: keepPreviousData,
    });

export function usePlanActions(roomId: string) {
    const queries = useQueryClient();
    const toast = useToast();
    const settle = () =>
        Promise.all([
            queries.invalidateQueries({ queryKey: roomKeys.plans(roomId) }),
            queries.invalidateQueries({ queryKey: roomKeys.lists }),
        ]);
    return {
        save: useMutation({
            mutationFn: ({
                planId,
                ...draft
            }: api.PlanDraft & { planId?: string }) =>
                api.savePlan(roomId, draft, planId),
            onSuccess: settle,
        }),
        drop: useMutation({
            mutationFn: (planId: string) => api.dropPlan(roomId, planId),
            onError: toast.error,
            onSettled: settle,
        }),
        remind: useMutation({
            mutationFn: ({ id, wanted }: { id: string; wanted: boolean }) =>
                api.remind(roomId, id, wanted),
            onSuccess: (_, { wanted }) => {
                if (wanted) toast.success('willRemind');
            },
            onError: toast.error,
            onSettled: () =>
                Promise.all([
                    settle(),
                    // Whether pages outside the room have to listen.
                    queries.invalidateQueries({ queryKey: featuresKey }),
                ]),
        }),
        share: useMutation({
            mutationFn: ({
                id,
                attemptId,
            }: {
                id: string;
                attemptId: string | null;
            }) => api.shareScore(roomId, id, attemptId),
            onError: toast.error,
            onSettled: settle,
        }),
    };
}
