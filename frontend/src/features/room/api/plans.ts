import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { unwrap } from './rooms';

type Schemas = components['schemas'];
export type Plan = Schemas['StudyPlanResponse'];
export type PlanDraft = Schemas['SavePlanRequest'];
export type PlanScore = Schemas['PlanScoreResponse'];
export type PlannedTest = Pick<Schemas['TestSummaryResponse'], 'id' | 'title'>;

const at = (roomId: string, planId?: string) =>
    planId ? `/rooms/${roomId}/plans/${planId}` : `/rooms/${roomId}/plans`;

export const getPlans = (roomId: string) =>
    apiClient.get<{ data: Plan[] }>(at(roomId)).then(unwrap);

/** Changes the plan with this id, or makes a new one. */
export const savePlan = (roomId: string, draft: PlanDraft, planId?: string) =>
    (planId
        ? apiClient.put<{ data: Plan }>(at(roomId, planId), draft)
        : apiClient.post<{ data: Plan }>(at(roomId), draft)
    ).then(unwrap);

export const dropPlan = (roomId: string, planId: string) =>
    apiClient.delete(at(roomId, planId));

export const remind = (roomId: string, planId: string, wanted: boolean) =>
    wanted
        ? apiClient.put(`${at(roomId, planId)}/reminder`)
        : apiClient.delete(`${at(roomId, planId)}/reminder`);

export const getScores = (roomId: string, planId: string) =>
    apiClient
        .get<{ data: PlanScore[] }>(`${at(roomId, planId)}/scores`)
        .then(unwrap);

/** Without an attempt the score is taken back. */
export const shareScore = (
    roomId: string,
    planId: string,
    attemptId: string | null,
) =>
    attemptId
        ? apiClient.put(`${at(roomId, planId)}/score`, { attemptId })
        : apiClient.delete(`${at(roomId, planId)}/score`);

/** Open tests whose title has this text. */
export const findTests = (title: string) =>
    apiClient
        .get<{ data: Schemas['TestSummaryResponse'][] }>('/tests', {
            params: { title: title || undefined, size: 5 },
        })
        .then(unwrap);

/** The learner's last finished try at a test since a moment, or null. */
export const findAttempt = (testId: string, since: string) =>
    apiClient
        .get<{ data: Schemas['AttemptSummaryResponse'][] }>('/attempts', {
            params: {
                testId,
                status: ['SUBMITTED', 'GRADING', 'GRADED'],
                size: 20,
            },
            // status=A&status=B: Spring does not read the brackets axios adds.
            paramsSerializer: { indexes: null },
        })
        .then(unwrap)
        .then(
            (attempts) =>
                attempts
                    .filter(
                        ({ submittedAt }) =>
                            submittedAt &&
                            Date.parse(submittedAt) >= Date.parse(since),
                    )
                    .sort((a, b) =>
                        b.submittedAt!.localeCompare(a.submittedAt!),
                    )[0] ?? null,
        );
