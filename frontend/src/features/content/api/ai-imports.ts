import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import type { Scope, Upload } from './tests';

type Schemas = components['schemas'];
export type AiImport = Schemas['AiImportResponse'];
export type AiImportOverview = Schemas['AiImportOverviewResponse'];
export type StartAiImport = Schemas['StartAiImportRequest'];
export type TestSource = Schemas['TestSourceResponse'];
export type SourceMark = Schemas['TestSourceMark'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (id: string) => `/my/test-imports/${encodeURIComponent(id)}`;

export const getAiImports = () =>
    apiClient.get<{ data: AiImportOverview }>('/my/test-imports').then(unwrap);

export const getAiImport = (id: string) =>
    apiClient.get<{ data: AiImport }>(at(id)).then(unwrap);

export const createSourceUpload = (contentType: string) =>
    apiClient
        .post<{ data: Upload }>('/my/test-imports/uploads', { contentType })
        .then(unwrap);

export const startAiImport = (body: StartAiImport) =>
    apiClient.post<{ data: AiImport }>('/my/test-imports', body).then(unwrap);

/** A new import with the files of a failed one. */
export const retryAiImport = (id: string) =>
    apiClient.post<{ data: AiImport }>(`${at(id)}/retry`).then(unwrap);

export const deleteAiImport = (id: string) => apiClient.delete(at(id));

/** What AI read a test from. Empty for every other test. */
export const getTestSource = (scope: Scope, testId: string) =>
    apiClient
        .get<{
            data: TestSource;
        }>(`/${scope}/tests/${encodeURIComponent(testId)}/source`)
        .then(unwrap);
