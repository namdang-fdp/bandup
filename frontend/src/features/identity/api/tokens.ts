import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Token = Schemas['TokenResponse'];
export type NewToken = Schemas['CreateTokenRequest'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

/** Newest first, the expired ones included. */
export const listTokens = () =>
    apiClient.get<{ data: Token[] }>('/account/tokens').then(unwrap);

/** The answer is the only time anyone sees the token. */
export const createToken = (request: NewToken) =>
    apiClient
        .post<{
            data: Schemas['CreatedTokenResponse'];
        }>('/account/tokens', request)
        .then(unwrap);

export const revokeToken = (id: string) =>
    apiClient.delete(`/account/tokens/${encodeURIComponent(id)}`);
