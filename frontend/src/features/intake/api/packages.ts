import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type PackageSummary = Schemas['PackageSummaryResponse'];
export type SentPackage = Schemas['SentPackageResponse'];
export type PackageItem = Schemas['PackageItemResponse'];
export type Finding = Schemas['FindingResponse'];
export type ReviewPackageSummary = Schemas['ReviewPackageSummaryResponse'];
export type ReviewPackage = Schemas['ReviewPackageResponse'];
export type ReviewItem = Schemas['ReviewPackageItemResponse'];
export type PackageAction = Schemas['PackageActionResponse'];
export type SolveCost = Schemas['SolveCostResponse'];
/** An item as the reviewer saw it. */
export type SeenItem = Schemas['ReviewedItemRequest'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

/** Packages of the caller, newest first. */
export const listPackages = (params: {
    page: number;
    size: number;
    type?: string;
}) =>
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

const at = (id: string) => `/admin/intake/packages/${encodeURIComponent(id)}`;

/** Packages that ask to be published, newest first. */
export const listReviewPackages = (params: { page: number; size: number }) =>
    apiClient
        .get<{
            data: ReviewPackageSummary[];
            meta: { total: number };
        }>('/admin/intake/packages', { params })
        .then(({ data }) => data);

export const getReviewPackage = (id: string) =>
    apiClient.get<{ data: ReviewPackage }>(at(id)).then(unwrap);

/** Fails with ITEM_CHANGED when `revision` no longer waits. */
export const viewItem = (id: string, itemId: string, revision: string) =>
    apiClient.post(`${at(id)}/items/${encodeURIComponent(itemId)}/view`, {
        revision,
    });

export const publishItems = (id: string, items: SeenItem[]) =>
    apiClient
        .post<{ data: PackageAction }>(`${at(id)}/publish`, { items })
        .then(unwrap);

export const returnItems = (id: string, items: SeenItem[], note: string) =>
    apiClient
        .post<{ data: PackageAction }>(`${at(id)}/return`, { items, note })
        .then(unwrap);

/** Takes down everything of it that is published. */
export const retractPackage = (id: string, note: string) =>
    apiClient
        .post<{ data: PackageAction }>(`${at(id)}/retract`, { note })
        .then(unwrap);

/** Free. */
export const getSolveCost = (id: string, items: SeenItem[]) =>
    apiClient
        .post<{ data: SolveCost }>(`${at(id)}/solve-cost`, { items })
        .then(unwrap);

/** Costs money. */
export const solveItems = (id: string, items: SeenItem[]) =>
    apiClient
        .post<{ data: PackageAction }>(`${at(id)}/solve`, { items })
        .then(unwrap);
