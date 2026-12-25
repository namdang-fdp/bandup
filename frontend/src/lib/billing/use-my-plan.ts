import { useQuery } from '@tanstack/react-query';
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
