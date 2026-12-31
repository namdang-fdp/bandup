import {
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    pollAfter,
    usualWait,
} from '../../../../frontend/src/features/practice/utils/gradings';
import type {
    ExamCode,
    Skill,
} from '../../../../frontend/src/lib/exam/exam-structure';
import { serverNow } from '~/lib/server-clock';
import {
    abandonAttempt,
    getAttempt,
    getPaper,
    getResult,
    getUses,
    listAttempts,
    listParts,
    listTakenParts,
    pageSize,
    requestGrading,
    startAttempt,
    type Attempt,
    type AttemptResult,
    type AttemptStatus,
    type Grading,
} from './api';
import {
    attemptKey,
    attemptsKey,
    paperKey,
    partsKey,
    resultKey,
    usesKey,
} from './keys';

export const useParts = (exam: ExamCode) =>
    useQuery({ queryKey: partsKey(exam), queryFn: () => listParts(exam) });
export const useTakenParts = () =>
    useQuery({
        queryKey: [...attemptsKey, 'parts'],
        queryFn: listTakenParts,
    });

/** What was begun and not handed in, the latest first. A mock exam goes on where it was begun. */
export const useOpenAttempts = () =>
    useQuery({
        queryKey: [...attemptsKey, 'open'],
        queryFn: () => listAttempts({ status: ['IN_PROGRESS'] }, 0),
        select: ({ data }) => data.filter(({ mode }) => mode === 'PRACTICE'),
    });

export const useAttempts = (status: AttemptStatus[], skill?: Skill) =>
    useInfiniteQuery({
        queryKey: [...attemptsKey, 'history', status, skill ?? null],
        queryFn: ({ pageParam }) => listAttempts({ status, skill }, pageParam),
        initialPageParam: 0,
        getNextPageParam: ({ meta }, pages) =>
            pages.length * pageSize < meta.total ? pages.length : undefined,
    });

export const useAttempt = (id: string) =>
    useQuery({ queryKey: attemptKey(id), queryFn: () => getAttempt(id) });

/** Asked for once. Only its links grow old, and `refetch` gets new ones. */
export const usePaper = (id: string, enabled = true) =>
    useQuery({
        queryKey: paperKey(id),
        queryFn: () => getPaper(id),
        staleTime: Infinity,
        enabled,
    });

/** Asks again by itself while an essay is being graded. */
export const useResult = (id: string) =>
    useQuery({
        queryKey: resultKey(id),
        queryFn: () => getResult(id),
        refetchInterval: ({ state }) => pollAfter(state.data, serverNow()),
    });

/** Starts an attempt and opens it. */
export function useStart() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: startAttempt,
        onSuccess: (attempt) => {
            queries.setQueryData(attemptKey(attempt.id), attempt);
            void queries.invalidateQueries({ queryKey: attemptsKey });
            // Going back leads to the library, not to the question what to start.
            router.dismissTo('/tests');
            router.push(`/attempt/${attempt.id}`);
        },
    });
}

/** The same parts again, with as much time as before. */
export const again = ({
    testId,
    sections,
    startedAt,
    deadlineAt,
}: Attempt) => ({
    testId,
    sectionIds: sections.map(({ sectionId }) => sectionId),
    ...(deadlineAt && {
        timeLimitSeconds: Math.round(
            (Date.parse(deadlineAt) - Date.parse(startedAt)) / 1000,
        ),
    }),
});

export function useAbandon() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: abandonAttempt,
        onSettled: (_, __, id) => {
            void queries.invalidateQueries({ queryKey: attemptKey(id) });
            void queries.invalidateQueries({ queryKey: attemptsKey });
        },
    });
}

const essayUses = 'AI_WRITING_GRADING';
export const useGradingUses = (enabled: boolean) =>
    useQuery({
        queryKey: usesKey(essayUses),
        queryFn: () => getUses(essayUses),
        enabled,
    });

/** Asks for the grade of an essay. Asking twice is safe: the server answers with what it has. */
export function useGrade(attemptId: string) {
    const queries = useQueryClient();
    const queryKey = resultKey(attemptId);
    return useMutation({
        mutationFn: (questionId: string) =>
            requestGrading(attemptId, questionId),
        onSuccess: async (grading, questionId) => {
            // An answer from before the request would take the grading away again.
            await queries.cancelQueries({ queryKey });
            queries.setQueryData<AttemptResult>(
                queryKey,
                (result) => result && withGrading(result, questionId, grading),
            );
        },
        // The request may have arrived all the same, or things changed since the page was opened.
        onError: () => void queries.invalidateQueries({ queryKey }),
        onSettled: () =>
            void queries.invalidateQueries({ queryKey: usesKey(essayUses) }),
    });
}

const withGrading = (
    result: AttemptResult,
    questionId: string,
    grading: Grading,
): AttemptResult => ({
    ...result,
    sections: result.sections.map((section) => ({
        ...section,
        groups: section.groups.map((group) => ({
            ...group,
            questions: group.questions.map((question) =>
                question.questionId === questionId
                    ? { ...question, grading }
                    : question,
            ),
        })),
    })),
});

/** Whether a grading has been waiting for longer than they usually do. */
export function useSlow(requestedAt?: string) {
    const [slow, setSlow] = useState<string>();
    useEffect(() => {
        if (!requestedAt) return;
        const left = Date.parse(requestedAt) + usualWait - serverNow();
        const timer = setTimeout(() => setSlow(requestedAt), Math.max(0, left));
        return () => clearTimeout(timer);
    }, [requestedAt]);
    return !!requestedAt && slow === requestedAt;
}
