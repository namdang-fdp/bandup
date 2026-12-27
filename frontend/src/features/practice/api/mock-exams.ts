import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { followServer, type AnswerItem } from './attempts';

type Schemas = components['schemas'];
export type MockExam = Schemas['MockExamResponse'];
export type MockExamLobby = Schemas['MockExamLobbyResponse'];
export type MockExamPaper = Schemas['MockExamPaperResponse'];
export type Recording = Schemas['MockExamRecording'];
export type ExamAudio = Schemas['MockExamAudioResponse'];
export type ExamSpeaking = Schemas['MockExamSpeakingResponse'];
export type ExamResult = Schemas['MockExamResultResponse'];
export type ExamSkill = NonNullable<MockExam['skill']>;
export type OpenSpeaking = Schemas['OpenExamSpeakingRequest'];

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (id: string) => `/mock-exams/${encodeURIComponent(id)}`;

/** Every answer tells the time of the server, more exactly than its header does. */
function withClock<T extends { serverNow: string }>(
    response: AxiosResponse<{ data: T }>,
) {
    const data = unwrap(response);
    followServer(data.serverNow);
    return data;
}

/** What awaits the learner, before anything starts. Only for tests with all four skills. */
export const getLobby = (testId: string) =>
    apiClient
        .get<{
            data: MockExamLobby;
        }>(`/mock-exams/tests/${encodeURIComponent(testId)}`)
        .then(unwrap);

/** The exam that is running, if any. */
export const getRunningExam = () =>
    apiClient
        .get<{ data?: MockExam }>('/mock-exams/current')
        .then(({ data }) => data.data ?? null);

export const startExam = (testId: string) =>
    apiClient
        .post<{ data: MockExam }>('/mock-exams', { testId })
        .then(withClock);

export const getExam = (id: string) =>
    apiClient.get<{ data: MockExam }>(at(id)).then(withClock);

/** The open skill, without its recordings: those are played one by one. */
export const getExamPaper = (id: string) =>
    apiClient.get<{ data: MockExamPaper }>(`${at(id)}/paper`).then(unwrap);

/** Starts a recording, or tells since when it plays. It cannot be started twice. */
export const playRecording = (id: string, mediaId: string) =>
    apiClient
        .post<{
            data: ExamAudio;
        }>(`${at(id)}/audio/${encodeURIComponent(mediaId)}`)
        .then(withClock);

export const saveExamAnswers = (id: string, answers: AnswerItem[]) =>
    apiClient
        .put<{ data: MockExam }>(
            `${at(id)}/answers`,
            { answers },
            { timeout: 30_000 },
        )
        .then(withClock);

/** Hands in one skill together with what was not saved yet. Sent again, it changes nothing. */
export const finishSkill = (
    id: string,
    skill: ExamSkill,
    answers: AnswerItem[],
) =>
    apiClient
        .post<{ data: MockExam }>(
            `${at(id)}/finish`,
            { skill, answers },
            { timeout: 15_000 },
        )
        .then(withClock);

/** Ends the break before its time. */
export const endBreak = (id: string) =>
    apiClient.post<{ data: MockExam }>(`${at(id)}/continue`).then(withClock);

export const abandonExam = (id: string) =>
    apiClient.post<{ data: MockExam }>(`${at(id)}/abandon`).then(withClock);

/** Opens the speaking room, once the papers are handed in. */
export const openSpeaking = (id: string, body: OpenSpeaking) =>
    apiClient
        .post<{ data: ExamSpeaking }>(`${at(id)}/speaking`, body)
        .then(unwrap);

/** Leaves the speaking part out for good. */
export const skipSpeaking = (id: string) =>
    apiClient
        .post<{ data: ExamSpeaking }>(`${at(id)}/speaking/skip`)
        .then(unwrap);

export const getExamResult = (id: string) =>
    apiClient.get<{ data: ExamResult }>(`${at(id)}/result`).then(unwrap);
