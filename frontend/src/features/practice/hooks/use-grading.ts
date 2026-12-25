import { useMutation, useQueryClient } from '@tanstack/react-query';
import { planKey, useMyPlan } from '@/lib/billing/use-my-plan';
import {
    requestGrading,
    type AttemptResult,
    type ResultQuestion,
} from '../api/attempts';
import { resultKey } from './use-attempts';

/** Asks AI to grade an essay. Asking twice is safe: Spring answers with the grading it has. */
export function useGrade(attemptId: string) {
    const queries = useQueryClient();
    const queryKey = resultKey(attemptId);
    return useMutation({
        // Without a network it fails at once, instead of being sent whenever there is one again.
        networkMode: 'always',
        mutationFn: (questionId: string) =>
            requestGrading(attemptId, questionId),
        onSuccess: async (grading, questionId) => {
            // An answer from before the request would take the grading away again.
            await queries.cancelQueries({ queryKey });
            queries.setQueryData<AttemptResult>(
                queryKey,
                (result) =>
                    result &&
                    change(result, questionId, (question) => ({
                        ...question,
                        grading,
                    })),
            );
        },
        // The request may have arrived all the same, or things changed since the page was opened.
        onError: () => void queries.invalidateQueries({ queryKey }),
        onSettled: () => void queries.invalidateQueries({ queryKey: planKey }),
    });
}

const change = (
    result: AttemptResult,
    questionId: string,
    to: (question: ResultQuestion) => ResultQuestion,
): AttemptResult => ({
    ...result,
    sections: result.sections.map((section) => ({
        ...section,
        groups: section.groups.map((group) => ({
            ...group,
            questions: group.questions.map((question) =>
                question.questionId === questionId ? to(question) : question,
            ),
        })),
    })),
});

/** How many essays the plan still grades. Undefined until that is known. */
export function useGradingUses(enabled: boolean) {
    const { data, isPending } = useMyPlan(enabled);
    const access = data?.features.find(
        ({ feature }) => feature === 'AI_WRITING_GRADING',
    );
    return {
        loading: enabled && isPending,
        uses: data && {
            status: access?.status ?? 'LOCKED',
            quota: access?.quota ?? 0,
            left: access ? Math.max(0, access.quota - access.used) : 0,
            resetsAt: access?.resetsAt ?? null,
        },
    };
}
