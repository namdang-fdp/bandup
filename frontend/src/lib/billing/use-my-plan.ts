import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Plan = components['schemas']['MyPlanResponse'];

export const planKey = ['billing', 'me'];

/** What the plan of the user still allows. Every use of an AI feature changes it. */
export const useMyPlan = (enabled = true) =>
    useQuery({
        queryKey: planKey,
        queryFn: () =>
            apiClient
                .get<{ data: Plan }>('/billing/me')
                .then(({ data }) => data.data),
        enabled,
    });

/** The plans on sale. Empty while nothing is sold, except for administrators. */
export const usePlans = (enabled = true) =>
    useQuery({
        queryKey: ['billing', 'plans'],
        queryFn: () =>
            apiClient
                .get<{ data: components['schemas']['PlanResponse'][] }>(
                    '/billing/plans',
                )
                .then(({ data }) => data.data),
        enabled,
    });

/** Claims the free AI uses. Asking twice is safe: Spring answers with the plan as it is. */
export function useClaimFreeAi() {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: () =>
            apiClient
                .post<{ data: Plan }>('/billing/free-ai')
                .then(({ data }) => data.data),
        onSuccess: async (plan) => {
            // An answer from before the claim would take the uses away again.
            await queries.cancelQueries({ queryKey: planKey });
            queries.setQueryData(planKey, plan);
        },
    });
}
