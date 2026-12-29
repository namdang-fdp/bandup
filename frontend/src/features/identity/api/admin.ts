import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Member = components['schemas']['UserResponse'];
type SecurityRequest = components['schemas']['SecurityActionRequest'];
export type SecurityAction = SecurityRequest['action'];
export type Erasure = components['schemas']['ErasureResponse'];
export type ErasurePreview = components['schemas']['ErasurePreviewResponse'];
type ErasureOrder = components['schemas']['EraseAccountRequest'];
type ErasureCancel = components['schemas']['CancelErasureRequest'];
export type Role = 'USER' | 'ADMIN' | 'CONTENT_REVIEWER';

export const getMember = (id: string) =>
    apiClient
        .get<{ data: Member[] }>('/admin/users', { params: { ids: id } })
        // Null, as a query may not answer with nothing.
        .then(({ data }) => data.data[0] ?? null);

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

const erasurePath = (userId: string) =>
    `/admin/users/${encodeURIComponent(userId)}/erasure`;

/** What deleting this account would delete. */
export const getErasurePreview = (userId: string) =>
    apiClient
        .get<{ data: ErasurePreview }>(`${erasurePath(userId)}/preview`)
        .then(({ data }) => data.data);

/** The latest order. Null when nobody asked to delete this account. */
export const getErasure = (userId: string) =>
    apiClient
        .get<{ data?: Erasure }>(erasurePath(userId))
        .then(({ data }) => data.data ?? null);

export const orderErasure = (userId: string, request: ErasureOrder) =>
    apiClient.post(erasurePath(userId), request);

export const cancelErasure = (userId: string, request: ErasureCancel) =>
    apiClient.post(`${erasurePath(userId)}/cancel`, request);

export const retryErasure = (userId: string) =>
    apiClient.post(`${erasurePath(userId)}/retry`);
