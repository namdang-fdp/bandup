import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Unread = components['schemas']['UnreadCountResponse'];

/** Every query about notifications starts with it. */
export const notificationsKey = 'notifications';

/** How many the user has not read. Asked again every minute while the tab is in sight. */
export const useUnread = ({ watch = false } = {}) =>
    useQuery({
        queryKey: [notificationsKey, 'unread'],
        queryFn: () =>
            apiClient
                .get<{ data: Unread }>('/notifications/unread-count')
                .then(({ data }) => data.data.unread),
        // The shell watches for the whole page; everyone else only shows the number.
        enabled: watch,
        refetchInterval: 60_000,
    }).data ?? 0;
