import { http } from '~/lib/api/client';
import type { components } from '~/lib/api/schema';

type Schemas = components['schemas'];
export type Attempt = Schemas['AttemptResponse'];
export type AttemptSummary = Schemas['AttemptSummaryResponse'];
export type AttemptStatus = Attempt['status'];
export type Paper = Schemas['TestPaper'];
export type PaperSection = Schemas['TestPaperSection'];
export type PaperGroup = Schemas['TestPaperGroup'];
export type PaperQuestion = Schemas['TestPaperQuestion'];
export type PaperMedia = Schemas['TestPaperMedia'];
export type AttemptResult = Schemas['AttemptResultResponse'];
export type ResultQuestion = Schemas['AttemptResultQuestion'];
export type Grading = Schemas['GradingResponse'];
export type Score = Schemas['ScoreResponse'];
export type TestParts = Schemas['TestPartsResponse'];
export type TestPart = Schemas['TestPartResponse'];
export type TakenPart = Schemas['AttemptPartResponse'];
export type AnswerItem = Schemas['AnswerItemRequest'];
export type StartAttempt = Schemas['StartAttemptRequest'];

const at = (id: string) => `/attempts/${encodeURIComponent(id)}`;

/** Every published test of the exam as its parts, newest first. */
export const listParts = (examCode: 'IELTS' | 'VSTEP') =>
    http.get<TestParts[]>('/tests/parts', { query: { examCode } });

/** The last time the learner handed in each part. */
export const listTakenParts = () => http.get<TakenPart[]>('/attempts/parts');

export const startAttempt = (body: StartAttempt) =>
    http.write<Attempt>('POST', '/attempts', body);

export const pageSize = 20;

export const listAttempts = (
    filter: { status: AttemptStatus[]; skill?: TestPart['skill'] },
    page: number,
    size = pageSize,
) => http.list<AttemptSummary>('/attempts', { ...filter, page, size });

export const getAttempt = (id: string) => http.get<Attempt>(at(id));

/** The questions, without their answers. Media links work for one hour. */
export const getPaper = (id: string) =>
    http
        .get<Schemas['AttemptPaperResponse']>(`${at(id)}/paper`)
        .then(({ paper }) => paper);

/** Replaces these answers and keeps the others. At most 100 at a time. */
export const saveAnswers = (id: string, answers: AnswerItem[]) =>
    http.write<Attempt>(
        'PUT',
        `${at(id)}/answers`,
        { answers },
        { timeoutMs: 30_000 },
    );

/** Handed in again, it gives the same result. */
export const submitAttempt = (id: string) =>
    http.write<AttemptResult>('POST', `${at(id)}/submit`, undefined, {
        timeoutMs: 30_000,
    });

/** Holds the right answers. Fails with ATTEMPT_NOT_SUBMITTED before that. */
export const getResult = (id: string) =>
    http.get<AttemptResult>(`${at(id)}/result`);

/** Takes one use of the plan. The grade appears in the result some seconds later. */
export const requestGrading = (id: string, questionId: string) =>
    http.write<Grading>(
        'POST',
        `${at(id)}/answers/${encodeURIComponent(questionId)}/grading`,
        undefined,
        { timeoutMs: 30_000 },
    );

export const abandonAttempt = (id: string) =>
    http.write('POST', `${at(id)}/abandon`);

/** What is left of a feature. Null for one the plan does not have. */
export const getUses = (feature: string) =>
    http
        .get<Schemas['MyPlanResponse']>('/billing/me')
        .then(
            ({ features }) =>
                features.find((one) => one.feature === feature) ?? null,
        );
