import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import type { TestSource } from './ai-imports';

type Schemas = components['schemas'];
export type Generation = Schemas['GenerationResponse'];
export type GenerationOverview = Schemas['GenerationOverviewResponse'];
export type StartGeneration = Schemas['StartGenerationRequest'];
export type Estimate = Schemas['GenerationEstimateResponse'];
export type Sample = Schemas['TestSampleResponse'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const all = '/my/test-generations';
const at = (id: string) => `${all}/${encodeURIComponent(id)}`;

export const getGenerations = () =>
    apiClient.get<{ data: GenerationOverview }>(all).then(unwrap);

export const getGeneration = (id: string) =>
    apiClient.get<{ data: Generation }>(at(id)).then(unwrap);

/** Published tests with this part. */
export const getSamples = (
    params: Pick<StartGeneration, 'examCode' | 'partCode'> & { title: string },
) =>
    apiClient
        .get<{ data: Sample[] }>(`${all}/samples`, { params })
        .then(unwrap);

export const estimateGeneration = (body: StartGeneration) =>
    apiClient.post<{ data: Estimate }>(`${all}/estimate`, body).then(unwrap);

export const startGeneration = (body: StartGeneration) =>
    apiClient.post<{ data: Generation }>(all, body).then(unwrap);

/** Goes on with what a failed one has done. */
export const retryGeneration = (id: string) =>
    apiClient.post<{ data: Generation }>(`${at(id)}/retry`).then(unwrap);

export const deleteGeneration = (id: string) => apiClient.delete(at(id));

/** Where solving a generated test again did not agree. */
export const getGenerationCheck = (testId: string) =>
    apiClient
        .get<{
            data: TestSource;
        }>(`/my/tests/${encodeURIComponent(testId)}/generation-check`)
        .then(unwrap);
