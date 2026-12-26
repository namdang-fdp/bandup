import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Notification = components['schemas']['NotificationResponse'];
type Page = {
    data: Notification[];
    meta: { page: number; size: number; total: number };
};

export const listNotifications = (page: number) =>
    apiClient
        .get<Page>('/notifications', { params: { page, size: 10 } })
        .then(({ data }) => data);

/** Without an id: all of them. */
export const markRead = (id?: string) =>
    apiClient.post(
        id
            ? `/notifications/${encodeURIComponent(id)}/read`
            : '/notifications/read',
    );
