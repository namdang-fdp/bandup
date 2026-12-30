import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export const featuresKey = ['room-features'];

/** Whether this server has study rooms, calls and the shared alley switched on. Off until it says so. */
export function useRoomFeatures() {
    const { data, isPending } = useQuery({
        queryKey: featuresKey,
        queryFn: () =>
            apiClient
                .get<{ data: components['schemas']['RoomFeaturesResponse'] }>(
                    '/rooms/features',
                )
                .then(({ data }) => data.data),
        staleTime: 10 * 60_000,
    });
    return {
        rooms: data?.rooms ?? false,
        calls: data?.calls ?? false,
        /** Whether other people walk in the alley. */
        alley: data?.alley ?? false,
        /** Whether a study time is near that the learner wants to hear of. */
        reminded: data?.reminded ?? false,
        /** Whether it is still too early to say. */
        pending: isPending,
    };
}
