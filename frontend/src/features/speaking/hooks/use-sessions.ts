import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { planKey } from '@/lib/billing/use-my-plan';
import {
    cancelSession,
    deleteRecordings,
    getSession,
    getTest,
    gradeAgain,
    listSessions,
    listSpeakingParts,
    listSpeakingTests,
    startSession,
    type Session,
} from '../api/speaking';

const KEY = ['speaking', 'sessions'];
const one = (id: string) => [...KEY, id];
export const triesKey = (id: string) => ['speaking', 'tries', id];

export const isOpen = ({ status }: Pick<Session, 'status'>) =>
    status === 'CREATED' || status === 'LIVE';
/** Whether something about it will still change by itself. */
export const isWaiting = (session: Session) =>
    isOpen(session) ||
    session.grading?.status === 'QUEUED' ||
    session.grading?.answers === 'QUEUED';

type Recorded = { recordingUrl: string | null };
/** Every reading signs new links. The one that is playing must stay the same. */
export const keepLink = <T extends Recorded>(next: T, before?: Recorded): T =>
    next.recordingUrl && before?.recordingUrl
        ? { ...next, recordingUrl: before.recordingUrl }
        : next;

/** `follow`: asks again until nothing changes any more. */
export function useSession(id: string, follow: boolean) {
    const queries = useQueryClient();
    return useQuery({
        queryKey: one(id),
        queryFn: async () => {
            const session = await getSession(id);
            const before = queries.getQueryData<Session>(one(id));
            // Only while the feedback comes: until the grade is there nothing plays.
            if (before?.grading?.answers !== 'QUEUED') return session;
            return {
                ...session,
                answers: session.answers.map((answer) =>
                    keepLink(
                        answer,
                        before.answers.find(({ turn }) => turn === answer.turn),
                    ),
                ),
            };
        },
        refetchInterval: ({ state }) =>
            follow && state.data && isWaiting(state.data) ? 3_000 : false,
        // The links to the recordings work for an hour, and a new one would stop what is playing.
        staleTime: Infinity,
        // The room still has what it was before the first word.
        refetchOnMount: follow ? 'always' : true,
        gcTime: 0,
        refetchOnWindowFocus: false,
    });
}

export const useSessions = (page: number, size: number) =>
    useQuery({
        queryKey: [...KEY, 'list', page, size],
        queryFn: () => listSessions(page, size),
        placeholderData: keepPreviousData,
    });

export const useSpeakingParts = (examCode: 'IELTS' | 'VSTEP') =>
    useQuery({
        queryKey: ['speaking', 'parts', examCode],
        queryFn: () => listSpeakingParts(examCode),
    });

export const useSpeakingTests = () =>
    useQuery({
        queryKey: ['speaking', 'tests'],
        queryFn: () => listSpeakingTests(),
    });

export const useSpeakingTest = (id: string | undefined) =>
    useQuery({
        queryKey: ['speaking', 'tests', id],
        queryFn: () => getTest(id!),
        enabled: !!id,
    });

/** After the last word: the result opens in a moment, and it must not show the session as it began. */
export function useRefreshSession(id: string) {
    const queries = useQueryClient();
    return useCallback(() => {
        void queries.invalidateQueries({ queryKey: one(id) });
        void queries.invalidateQueries({ queryKey: planKey });
    }, [queries, id]);
}

/** Opens a session and goes to its room. */
export function useStartSession() {
    const router = useRouter();
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: startSession,
        onSuccess: ({ id }) => router.push(`/speaking/${id}/room`),
        onSettled: () => {
            void queries.invalidateQueries({ queryKey: planKey });
            void queries.invalidateQueries({ queryKey: KEY });
        },
    });
}

export function useCancelSession() {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: cancelSession,
        onSettled: () => {
            void queries.invalidateQueries({ queryKey: planKey });
            void queries.invalidateQueries({ queryKey: KEY });
        },
    });
}

export function useGradeAgain(id: string) {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: () => gradeAgain(id),
        onSuccess: (session) => queries.setQueryData(one(id), session),
    });
}

export function useDeleteRecordings(id: string) {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: () => deleteRecordings(id),
        onSuccess: () =>
            Promise.all([
                queries.invalidateQueries({ queryKey: one(id) }),
                queries.invalidateQueries({ queryKey: triesKey(id) }),
            ]),
    });
}
