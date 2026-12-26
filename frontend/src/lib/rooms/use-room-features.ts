import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

/** Whether this server has study rooms and calls switched on. Off until it says so. */
export function useRoomFeatures() {
    const { data, isPending } = useQuery({
        queryKey: ['room-features'],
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
        /** Whether it is still too early to say. */
        pending: isPending,
    };
}

/** Before signing out: the auth service knows nothing about open rooms. */
export const closeRoomConnections = () =>
    apiClient.delete('/rooms/connections');
