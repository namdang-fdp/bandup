import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type TestFlag = Schemas['FlagResponse'];
export type MyTestFlag = Schemas['MyTestFlagResponse'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (id: string) => `/admin/flags/${encodeURIComponent(id)}`;

/** Open reports about any test, the most urgent first. */
export const listFlags = (params: { page: number; size: number }) =>
    apiClient
        .get<{
            data: TestFlag[];
            meta: { total: number };
        }>('/admin/flags', { params })
        .then(({ data }) => data);

export const resolveFlag = (id: string) => apiClient.post(`${at(id)}/resolve`);

export const dismissFlag = (id: string) => apiClient.post(`${at(id)}/dismiss`);

/** What learners reported about a test of the caller, without their notes. */
export const getMyFlags = (testId: string) =>
    apiClient
        .get<{
            data: MyTestFlag[];
        }>(`/my/tests/${encodeURIComponent(testId)}/flags`)
        .then(unwrap);
