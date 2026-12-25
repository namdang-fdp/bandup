import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type League = Schemas['LeagueResponse'];
export type LeagueRow = Schemas['LeagueRow'];

const unwrap = ({ data }: AxiosResponse<{ data: League }>) => data.data;

export const getLeague = () =>
    apiClient.get<{ data: League }>('/league').then(unwrap);

export const joinLeague = () =>
    apiClient.put<{ data: League }>('/league/membership').then(unwrap);

export const leaveLeague = () =>
    apiClient.delete<{ data: League }>('/league/membership').then(unwrap);
