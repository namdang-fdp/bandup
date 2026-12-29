import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type TestDraft = Schemas['TestDraftResponse'];
export type ManagedTest = Schemas['ManagedTestResponse'];
export type TestReview = Schemas['TestReviewResponse'];
export type PreviousTest = Schemas['PreviousTestResponse'];
export type PreviousVersion = Schemas['PreviousTestVersion'];
export type SaveTest = Schemas['SaveTestRequest'];
export type Problem = Schemas['Problem'];
export type Upload = Schemas['UploadResponse'];
export type MediaKind = Schemas['CreateUploadRequest']['kind'];
export type ExamCode = TestDraft['examCode'];
export type TestStatus = TestDraft['status'];

/** The author's own tests, or everything that was submitted. */
export type Scope = 'my' | 'admin';

export type TestFilter = {
    status?: TestStatus;
    examCode?: ExamCode;
    title?: string;
    page: number;
    size: number;
};

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (scope: Scope, id: string) =>
    `/${scope}/tests/${encodeURIComponent(id)}`;

/** One page of tests, with the total next to it. */
export const listTests = (scope: Scope, filter: TestFilter) =>
    apiClient
        .get<{
            data: ManagedTest[];
            meta: { total: number };
        }>(`/${scope}/tests`, { params: filter })
        .then(({ data }) => data);

export const getTest = (scope: Scope, id: string) =>
    apiClient.get<{ data: TestDraft }>(at(scope, id)).then(unwrap);

/** What a submitted test can be compared with. */
export const getPrevious = (id: string) =>
    apiClient
        .get<{ data: PreviousTest }>(`${at('admin', id)}/previous`)
        .then(unwrap);

/** Oldest step first. */
export const getReviews = (scope: Scope, id: string) =>
    apiClient
        .get<{ data: TestReview[] }>(`${at(scope, id)}/reviews`)
        .then(unwrap);

export const createTest = (body: SaveTest) =>
    apiClient.post<{ data: TestDraft }>('/my/tests', body).then(unwrap);

/** Fails with TEST_CHANGED when the draft was saved since `editVersion`. */
export const saveTest = (id: string, editVersion: number, body: SaveTest) =>
    apiClient
        .put<{ data: TestDraft }>(at('my', id), body, {
            params: { editVersion },
        })
        .then(unwrap);

export const deleteTest = (id: string) => apiClient.delete(at('my', id));

export const importTest = (body: SaveTest) =>
    apiClient
        .post<{ data: Schemas['ImportTestResponse'] }>('/my/tests/import', body)
        .then(unwrap);

export const createUpload = (kind: MediaKind, contentType: string) =>
    apiClient
        .post<{ data: Upload }>('/my/tests/uploads', { kind, contentType })
        .then(unwrap);

export const submitTest = (id: string) =>
    apiClient.post(`${at('my', id)}/submit`);

/** Takes a test that waits for review back into a draft. */
export const withdrawTest = (id: string) =>
    apiClient.post(`${at('my', id)}/withdraw`);

/** Copies a published test into a new draft of the caller. */
export const reviseTest = (scope: Scope, id: string) =>
    apiClient
        .post<{ data: TestDraft }>(`${at(scope, id)}/revisions`)
        .then(unwrap);

export const requestChanges = (
    id: string,
    submissionId: string,
    note: string,
) =>
    apiClient.post(`${at('admin', id)}/request-changes`, {
        submissionId,
        note,
    });

export const publishTest = (id: string, submissionId: string) =>
    apiClient.post(`${at('admin', id)}/publish`, { submissionId });

export const archiveTest = (id: string, note: string) =>
    apiClient.post(`${at('admin', id)}/archive`, { note });

/** Title and topic of one part of a published test. What is null is cleared. */
export const updatePart = ({
    testId,
    sectionId,
    ...body
}: { testId: string; sectionId: string } & Schemas['UpdatePartRequest']) =>
    apiClient.patch(
        `${at('admin', testId)}/parts/${encodeURIComponent(sectionId)}`,
        body,
    );
