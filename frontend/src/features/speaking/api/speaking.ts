import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Session = Schemas['SpeakingSessionResponse'];
export type SessionSummary = Schemas['SpeakingSummaryResponse'];
export type StartSession = Schemas['StartSpeakingRequest'];
export type Answer = Session['answers'][number];
export type Tries = Schemas['SpeakingTriesResponse'];
export type Try = Tries['tries'][number];
export type Grading = NonNullable<Session['grading']>;
export type ExaminerList = Schemas['ExaminerListResponse'];
export type ExaminerInfo = Schemas['ExaminerResponse'];
export type Voice = Schemas['SpeakingVoice'];
export type TestSummary = Schemas['TestSummaryResponse'];
export type SpeakingParts = Schemas['TestPartsResponse'];
export type Turn = Schemas['SpeakingQueueResponse'];
type Page<T> = {
    data: T[];
    meta: { page: number; size: number; total: number };
};

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (id: string) => `/speaking/sessions/${encodeURIComponent(id)}`;
const EXAMINERS = '/speaking/examiners';

export const startSession = (request: StartSession) =>
    apiClient
        .post<{ data: Session }>('/speaking/sessions', request)
        .then(unwrap);

/** The speaking parts of every published test of the exam, newest first. */
export const listSpeakingParts = (examCode: 'IELTS' | 'VSTEP') =>
    apiClient
        .get<{ data: SpeakingParts[] }>('/tests/parts', {
            params: { examCode, speaking: true },
        })
        .then(unwrap);

export const getSession = (id: string) =>
    apiClient.get<{ data: Session }>(at(id)).then(unwrap);

export const listSessions = (page: number, size: number) =>
    apiClient
        .get<Page<SessionSummary>>('/speaking/sessions', {
            params: { page, size },
        })
        .then(({ data }) => data);

/** Asks for a place in the room. Again keeps the turn. */
export const joinQueue = (id: string, usePass: boolean) =>
    apiClient.post<{ data: Turn }>(`${at(id)}/queue`, { usePass }).then(unwrap);

/** Null when the learner does not wait for a place. */
export const getTurn = () =>
    apiClient
        .get<{ data?: Turn }>('/speaking/queue')
        .then(({ data }) => data.data ?? null);

/** Opens the room once, within 30 seconds. */
export const getTicket = (id: string) =>
    apiClient
        .post<{ data: Schemas['RoomTicketResponse'] }>(
            `${at(id)}/ticket`,
            undefined,
            {
                timeout: 10_000,
            },
        )
        .then(unwrap);

/** Gives the use back. Does nothing once the room was entered. */
export const cancelSession = (id: string) => apiClient.post(`${at(id)}/cancel`);

export const gradeAgain = (id: string) =>
    apiClient.post<{ data: Session }>(`${at(id)}/grading`).then(unwrap);

export const deleteRecordings = (id: string) =>
    apiClient.delete(`${at(id)}/recordings`);

/** The questions of a session that were said again. */
export const listTries = (id: string) =>
    apiClient.get<{ data: Tries }>(`${at(id)}/tries`).then(unwrap);

export const prepareTry = (id: string, turn: number) =>
    apiClient
        .post<{ data: Schemas['SpeakingTryUploadResponse'] }>(
            `${at(id)}/answers/${turn}/tries/upload`,
        )
        .then(unwrap);

/** The same upload twice makes one try. */
export const sendTry = (id: string, turn: number, uploadKey: string) =>
    apiClient
        .post<{ data: Try }>(`${at(id)}/answers/${turn}/tries`, { uploadKey })
        .then(unwrap);

/** The better version of an answer. The first request waits until it was read. */
export const getBetterVoice = (id: string, turn: number) =>
    apiClient
        .post<{ data: Schemas['BetterVoiceResponse'] }>(
            `${at(id)}/answers/${turn}/voice`,
            undefined,
            { timeout: 60_000 },
        )
        .then(unwrap)
        .then(({ url }) => url);

/** Published tests with a speaking part. */
export const listSpeakingTests = (examCode?: string) =>
    apiClient
        .get<Page<Schemas['TestSummaryResponse']>>('/tests', {
            params: { skill: 'SPEAKING', examCode, size: 100 },
        })
        .then(({ data }) => data.data);

export const getTest = (id: string) =>
    apiClient
        .get<{ data: Schemas['TestOverviewResponse'] }>(
            `/tests/${encodeURIComponent(id)}`,
        )
        .then(unwrap);

export const listExaminers = () =>
    apiClient.get<{ data: ExaminerList }>(EXAMINERS).then(unwrap);

export const prepareUpload = () =>
    apiClient
        .post<{ data: Schemas['ExaminerUploadResponse'] }>(
            `${EXAMINERS}/uploads`,
        )
        .then(unwrap);

export const createExaminer = (request: Schemas['CreateExaminerRequest']) =>
    apiClient.post<{ data: ExaminerInfo }>(EXAMINERS, request).then(unwrap);

export const saveExaminer = (
    id: string,
    request: Schemas['SaveExaminerRequest'],
) =>
    apiClient
        .put<{ data: ExaminerInfo }>(`${EXAMINERS}/${id}`, request)
        .then(unwrap);

export const shareExaminer = (id: string, shared: boolean) =>
    apiClient
        .put<{ data: ExaminerInfo }>(`${EXAMINERS}/${id}/shared`, { shared })
        .then(unwrap);

export const deleteExaminer = (id: string) =>
    apiClient.delete(`${EXAMINERS}/${id}`);

export const listVoices = () =>
    apiClient.get<{ data: Voice[] }>('/speaking/voices').then(unwrap);

/** One sentence. The first request for a voice waits until Azure has spoken it. */
export const getVoiceSample = (code: string) =>
    apiClient
        .get<{ data: Schemas['SpeakingVoiceSample'] }>(
            `/speaking/voices/${encodeURIComponent(code)}/sample`,
            { timeout: 60_000 },
        )
        .then(unwrap)
        .then(({ url }) => url);
