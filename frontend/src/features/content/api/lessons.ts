import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import type { Upload } from './tests';

type Schemas = components['schemas'];
export type Lesson = Schemas['LessonResponse'];
export type CreateLesson = Schemas['CreateLessonRequest'];
export type UpdateLesson = Schemas['UpdateLessonRequest'];
export type LessonFileKind = Schemas['CreateLessonUploadRequest']['kind'];
export type LessonFilter = {
    status?: Lesson['status'];
    page: number;
    size: number;
};

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const root = '/admin/lessons';
const at = (id: string) => `${root}/${encodeURIComponent(id)}`;
type Reply = { data: Lesson };

/** One page of lessons, with the total next to it. */
export const listLessons = (filter: LessonFilter) =>
    apiClient
        .get<{
            data: Lesson[];
            meta: { total: number };
        }>(root, { params: filter })
        .then(({ data }) => data);

export const getLesson = (id: string) =>
    apiClient.get<Reply>(at(id)).then(unwrap);

export const createLessonUpload = (kind: LessonFileKind, contentType: string) =>
    apiClient
        .post<{ data: Upload }>(`${root}/uploads`, { kind, contentType })
        .then(unwrap);

/** Copies the files to their final place first, which takes seconds for a long video. */
export const createLesson = (body: CreateLesson) =>
    apiClient.post<Reply>(root, body, { timeout: 60_000 }).then(unwrap);

export const updateLesson = (id: string, body: UpdateLesson) =>
    apiClient.put<Reply>(at(id), body).then(unwrap);

/** Answers at once. The transcript is there when transcriptStatus is no longer DRAFTING. */
export const draftTranscript = (id: string) =>
    apiClient.post<Reply>(`${at(id)}/transcript-draft`).then(unwrap);

export const publishLesson = (id: string, revision: string | null) =>
    apiClient
        .post<Reply>(`${at(id)}/publish`, null, {
            params: { revision: revision ?? undefined },
        })
        .then(unwrap);

export const archiveLesson = (id: string) =>
    apiClient.post<Reply>(`${at(id)}/archive`).then(unwrap);
