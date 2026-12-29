import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Achievements = components['schemas']['AchievementsResponse'];

/** What earns the next free speaking session. Null for those who cannot earn one now. */
export const useNextSpeaking = (enabled: boolean) =>
    useQuery({
        // The same as on the page of the achievements.
        queryKey: ['engagement', 'achievements'],
        queryFn: () =>
            apiClient
                .get<{ data: Achievements }>('/achievements')
                .then(({ data }) => data.data),
        staleTime: 0,
        enabled,
    }).data?.nextSpeaking ?? null;
