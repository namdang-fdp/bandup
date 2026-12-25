import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components, paths } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Analysis = Schemas['AttemptAnalysisResponse'];
export type Signal = Schemas['QuestionSignalResponse'];
export type Progress = Schemas['ProgressResponse'];
export type SkillProgress = Schemas['SkillProgressResponse'];
export type StartingPoint = Schemas['StartingPointResponse'];
export type Point = Schemas['ProgressPointResponse'];
export type ProgressFilter =
    paths['/api/v1/analytics/progress']['get']['parameters']['query'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (id: string) => `/analytics/attempts/${encodeURIComponent(id)}`;

/** PENDING until an attempt was submitted and looked at, a moment later. */
export const getAnalysis = (id: string) =>
    apiClient.get<{ data: Analysis }>(at(id)).then(unwrap);

/** What the learner says about the guesses, or that they would rather not. */
export const confirmConfidence = (
    id: string,
    body: Schemas['ConfirmConfidenceRequest'],
) =>
    apiClient
        .put<{ data: Analysis }>(`${at(id)}/confirmation`, body)
        .then(unwrap);

/** A whole set of scores of one exam. It replaces the set before it. */
export const reportScores = (body: Schemas['ReportScoresRequest']) =>
    apiClient.post('/analytics/reported-scores', body);

export const getProgress = (params: ProgressFilter) =>
    apiClient
        .get<{ data: Progress }>('/analytics/progress', { params })
        .then(unwrap);
