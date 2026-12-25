import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Member = components['schemas']['UserResponse'];
type SecurityRequest = components['schemas']['SecurityActionRequest'];
export type SecurityAction = SecurityRequest['action'];
export type Role = 'USER' | 'ADMIN' | 'CONTENT_REVIEWER';

/** One page of users, with the total next to it. */
export const getUsers = (page: number, size: number) =>
    apiClient
        .get<{
            data: Member[];
            meta: { total: number };
        }>('/admin/users', { params: { page, size } })
        .then(({ data }) => data);

const rolePath = (userId: string, role: Role) =>
    `/admin/users/${encodeURIComponent(userId)}/roles/${role}`;

export const grantRole = (userId: string, role: Role) =>
    apiClient.put(rolePath(userId, role));

export const revokeRole = (userId: string, role: Role) =>
    apiClient.delete(rolePath(userId, role));

export const clearPublicPage = (userId: string) =>
    apiClient.delete(`/admin/users/${encodeURIComponent(userId)}/public-page`);

export const applySecurityAction = (userId: string, request: SecurityRequest) =>
    apiClient.post(
        `/admin/users/${encodeURIComponent(userId)}/security-actions`,
        request,
    );
