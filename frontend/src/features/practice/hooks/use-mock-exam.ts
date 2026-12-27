import {
    useMutation,
    useQuery,
    useQueryClient,
    type QueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { planKey } from '@/lib/billing/use-my-plan';
import {
    endBreak,
    getExam,
    getExamPaper,
    getExamResult,
    getLobby,
    getRunningExam,
    openSpeaking,
    skipSpeaking,
    startExam,
    type ExamSkill,
    type MockExam,
    type OpenSpeaking,
} from '../api/mock-exams';
import { attemptsKey } from './use-attempts';

const examsKey = ['practice', 'mock-exams'];
export const runningKey = [...examsKey, 'running'];
export const examKey = (id: string) => [...examsKey, id];
export const examResultKey = (id: string) => [...examsKey, 'result', id];

/** Keeps the newest state: an answer that was overtaken must not open a closed part again. */
export function keepExam(queries: QueryClient, exam: MockExam) {
    void queries.cancelQueries({ queryKey: examKey(exam.id) });
    queries.setQueryData<MockExam>(examKey(exam.id), (old) =>
        old && Date.parse(old.serverNow) > Date.parse(exam.serverNow)
            ? old
            : exam,
    );
}

export const useLobby = (testId: string) =>
    useQuery({
        queryKey: [...examsKey, 'lobby', testId],
        queryFn: () => getLobby(testId),
    });

export const useRunningExam = () =>
    useQuery({
        queryKey: runningKey,
        queryFn: getRunningExam,
        refetchOnMount: 'always',
    });

/** Asks again while somebody may still be in the speaking room. */
export const useExam = (id: string) =>
    useQuery({
        queryKey: examKey(id),
        queryFn: () => getExam(id),
        refetchOnMount: 'always',
        refetchInterval: ({ state }) =>
            state.data?.speaking?.state === 'OPEN' ? 3_000 : false,
    });

/** The open skill. Read anew by every visit, because it tells which recording comes next. */
export const useExamPaper = (id: string, skill: ExamSkill) =>
    useQuery({
        queryKey: [...examsKey, 'paper', id, skill],
        queryFn: () => getExamPaper(id),
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

export function useStartExam() {
    const queries = useQueryClient();
    const router = useRouter();
    return useMutation({
        networkMode: 'always',
        mutationFn: startExam,
        onSuccess: (exam) => {
            keepExam(queries, exam);
            void queries.invalidateQueries({ queryKey: attemptsKey });
            router.push(`/mock-exams/${exam.id}`);
        },
        // Another tab may have started one.
        onError: () => queries.invalidateQueries({ queryKey: runningKey }),
    });
}

export function useEndBreak(id: string) {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: () => endBreak(id),
        onSuccess: (exam) => keepExam(queries, exam),
    });
}

/** Opens the speaking part and goes to its room. */
export function useOpenSpeaking(id: string) {
    const queries = useQueryClient();
    const router = useRouter();
    return useMutation({
        networkMode: 'always',
        mutationFn: (choices: OpenSpeaking) => openSpeaking(id, choices),
        onSuccess: (speaking) => {
            queries.setQueryData<MockExam>(
                examKey(id),
                (old) => old && { ...old, speaking },
            );
            router.push(`/mock-exams/${id}/room`);
        },
        onSettled: () => queries.invalidateQueries({ queryKey: planKey }),
    });
}

export function useSkipSpeaking(id: string) {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: () => skipSpeaking(id),
        onSuccess: (speaking) =>
            queries.setQueryData<MockExam>(
                examKey(id),
                (old) => old && { ...old, speaking },
            ),
    });
}

/** Asks again while the speaking part is not graded yet. */
export const useExamResult = (id: string) =>
    useQuery({
        queryKey: examResultKey(id),
        queryFn: () => getExamResult(id),
        refetchOnMount: 'always',
        refetchInterval: ({ state }) =>
            ['OPEN', 'GRADING'].includes(state.data?.speaking.state ?? '')
                ? 4_000
                : false,
    });
