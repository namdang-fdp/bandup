import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type PackageSummary = Schemas['PackageSummaryResponse'];
export type SentPackage = Schemas['SentPackageResponse'];
export type PackageItem = Schemas['PackageItemResponse'];
export type Finding = Schemas['FindingResponse'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

/** Packages of the caller, newest first. */
export const listPackages = (params: { page: number; size: number }) =>
    apiClient
        .get<{
            data: PackageSummary[];
            meta: { total: number };
        }>('/intake/packages', { params })
        .then(({ data }) => data);

export const getPackage = (id: string) =>
    apiClient
        .get<{
            data: SentPackage;
        }>(`/intake/packages/${encodeURIComponent(id)}`)
        .then(unwrap);
