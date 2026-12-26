import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Ideas = Schemas['IdeaOverviewResponse'];
export type IdeaQuestion = Schemas['IdeaQuestion'];
/** One answer, with its feedback once that is ready. */
export type Idea = Schemas['IdeaResponse'];
export type IdeaFeedback = Schemas['IdeaFeedback'];
export type MissingTerm = Schemas['MissingTermResponse'];
export type NewIdeaQuestion = Schemas['NewIdeaQuestion'];
export type SubmitIdea = Schemas['SubmitIdeaRequest'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (id: string) => `/ideas/${encodeURIComponent(id)}`;

export const getIdeas = () =>
    apiClient.get<{ data: Ideas }>('/ideas').then(unwrap);

export const getIdea = (id: string) =>
    apiClient.get<{ data: Idea }>(at(id)).then(unwrap);

/** Feedback follows later: read the answer until its status changes. */
export const submitIdea = (body: SubmitIdea) =>
    apiClient.post<{ data: Idea }>('/ideas', body).then(unwrap);

/** Returns those that were new: a question that is there already is skipped. */
export const addQuestions = (questions: NewIdeaQuestion[]) =>
    apiClient
        .post<{ data: IdeaQuestion[] }>('/ideas/questions', { questions })
        .then(unwrap);

export const deleteQuestion = (id: string) =>
    apiClient.delete(`/ideas/questions/${encodeURIComponent(id)}`);

/** Newest first. */
export const listMissing = (params: { page: number; size: number }) =>
    apiClient
        .get<{
            data: MissingTerm[];
            meta: { total: number };
        }>('/ideas/terms', { params })
        .then(({ data }) => data);

/** Safe to send again: a word gets one card. */
export const saveMissing = ({ id, exerciseId }: MissingTerm) =>
    apiClient
        .post<{
            data: MissingTerm;
        }>(`${at(exerciseId)}/terms/${encodeURIComponent(id)}/card`)
        .then(unwrap);
