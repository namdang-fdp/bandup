import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Online = Schemas['OnlineResponse'];
export type TrafficDay = Schemas['TrafficDayResponse'];
export type BusyHour = Schemas['BusyHourResponse'];
export type PageUse = Schemas['PageUseResponse'];
export type RouteUse = Schemas['RouteUseResponse'];
export type Retention = Schemas['RetentionResponse'];
export type Failure = Schemas['FailureResponse'];
export type PersonRow = Schemas['PersonRowResponse'];
export type Person = Schemas['AccountViewResponse'];
export type AiUsage = Schemas['AiUsageResponse'];
export type FreeTier = Schemas['FreeTierResponse'];
export type Money = Schemas['MoneyResponse'];
export type Alert = Schemas['AlertResponse'];
export type System = Schemas['SystemResponse'];
export type FailedJob = Schemas['FailedJobResponse'];
export type FeatureRow = Schemas['FeatureResponse'];
export type FeatureCode = FeatureRow['code'];
export type FeatureLevel = FeatureRow['level'];
export type FeaturePerson = Schemas['FeaturePersonResponse'];
export type Setting = Schemas['SettingResponse'];
export type SettingCode = Setting['code'];
export type AdminAction = Schemas['AdminActionResponse'];
export type GivenUses = Schemas['GivenUsesResponse'];
export type GiveUses = Schemas['GiveUsesRequest'];
export type PeopleQuery = NonNullable<
    operations['list_21']['parameters']['query']
>;

export type Days = { from: string; to: string };
export type Page<T> = { data: T[]; meta: { total: number } };

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

export const read = <T>(path: string, params?: object) =>
    apiClient.get<{ data: T }>(`/admin/${path}`, { params }).then(unwrap);

/** A list with the number of everything next to it. */
export const readPage = <T>(path: string, params?: object) =>
    apiClient
        .get<Page<T>>(`/admin/${path}`, { params })
        .then(({ data }) => data);

export const write = <T>(
    method: 'post' | 'put' | 'delete',
    path: string,
    body?: object,
) =>
    apiClient
        .request<{ data: T }>({ method, url: `/admin/${path}`, data: body })
        .then(unwrap);
