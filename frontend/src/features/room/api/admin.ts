import { apiClient } from '@/lib/api/client';
import type { components, paths } from '@/lib/api/schema';
import { unwrap } from './rooms';

type Schemas = components['schemas'];
type Page<Item> = {
    data: Item[];
    meta: { page: number; size: number; total: number };
};
export type AdminRoom = Schemas['AdminRoomResponse'];
export type AdminReport = Schemas['AdminReportResponse'];
export type ReportStatus = AdminReport['status'];
export type RoomTotals = Schemas['RoomTotalsResponse'];
export type CallLock = Schemas['CallLockResponse'];
export type AdminAlley = Schemas['AdminAlleyResponse'];
export type RoomFilter = NonNullable<
    paths['/api/v1/admin/rooms']['get']['parameters']['query']
>;
export type ReportFilter = { handled: boolean; page: number; size: number };

const base = '/admin/rooms';

export const getTotals = () =>
    apiClient.get<{ data: RoomTotals }>(`${base}/totals`).then(unwrap);

export const listAdminRooms = (params: RoomFilter) =>
    apiClient.get<Page<AdminRoom>>(base, { params }).then(({ data }) => data);

export const listReports = (params: ReportFilter) =>
    apiClient
        .get<Page<AdminReport>>(`${base}/reports`, { params })
        .then(({ data }) => data);

export const listLocks = () =>
    apiClient.get<{ data: CallLock[] }>(`${base}/call-locks`).then(unwrap);

export const listAlleys = () =>
    apiClient.get<{ data: AdminAlley[] }>(`${base}/alleys`).then(unwrap);

export const showOut = (alleyId: string, userId: string) =>
    apiClient.delete(`${base}/alleys/${alleyId}/people/${userId}`);

export const closeAnyRoom = (id: string) => apiClient.delete(`${base}/${id}`);

export const handleReport = (id: string, status: ReportStatus) =>
    apiClient.put(`${base}/reports/${id}`, { status });

export const deleteReported = (id: string) =>
    apiClient.delete(`${base}/reports/${id}/message`);

export const lockCalls = (userId: string, locked: boolean) =>
    locked
        ? apiClient.put(`${base}/call-locks/${userId}`)
        : apiClient.delete(`${base}/call-locks/${userId}`);
