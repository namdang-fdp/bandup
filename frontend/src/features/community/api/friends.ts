import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Friend = components['schemas']['FriendResponse'];
export type FriendAction =
    'request' | 'accept' | 'remove' | 'block' | 'unblock';

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

export const getFriends = () =>
    apiClient.get<{ data: Friend[] }>('/friends').then(unwrap);

export const searchLearners = (q: string) =>
    apiClient
        .get<{ data: Friend[] }>('/friends/search', { params: { q } })
        .then(unwrap);

export const getFriend = (id: string) =>
    apiClient.get<{ data: Friend }>(`/friends/${id}`).then(unwrap);

export function changeFriend({
    id,
    action,
}: {
    id: string;
    action: FriendAction;
}) {
    const path = `/friends/${id}`;
    switch (action) {
        case 'request':
        case 'accept':
            return apiClient.post(`${path}/${action}`);
        case 'remove':
            return apiClient.delete(path);
        case 'block':
            return apiClient.put(`${path}/block`);
        case 'unblock':
            return apiClient.delete(`${path}/block`);
    }
}
