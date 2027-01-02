import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { router } from 'expo-router';
import {
    deleteRecordings,
    getPlan,
    getSession,
    getTest,
    gradeAgain,
    listExaminers,
    listSessions,
    listSpeakingTests,
    sendPulse,
    startSession,
    type Session,
} from './api';

const key = ['speaking'];
export const sessionKey = (id: string) => [...key, 'session', id];
const planKey = ['plan'];

export const isOpen = ({ status }: Pick<Session, 'status'>) =>
    status === 'CREATED' || status === 'LIVE';
/** Whether something about it will still change by itself. */
const isWaiting = (session: Session) =>
    isOpen(session) ||
    session.grading?.status === 'QUEUED' ||
    session.grading?.answers === 'QUEUED';

/** `follow`: asks again until nothing changes any more. */
export const useSpeakingSession = (id: string, follow: boolean) => {
    const queries = useQueryClient();
    return useQuery({
        queryKey: sessionKey(id),
        queryFn: async () => {
            const session = await getSession(id);
            const before = queries.getQueryData<Session>(sessionKey(id));
            // Every reading signs new links. The one that is playing must stay the same.
            return {
                ...session,
                answers: session.answers.map((answer) => ({
                    ...answer,
                    recordingUrl:
                        (answer.recordingUrl &&
                            before?.answers.find(
                                ({ turn }) => turn === answer.turn,
                            )?.recordingUrl) ||
                        answer.recordingUrl,
                })),
            };
        },
        refetchInterval: ({ state }) =>
            follow && state.data && isWaiting(state.data) ? 3_000 : false,
        staleTime: Infinity,
        // The room still has what it was before the first word.
        refetchOnMount: follow ? 'always' : true,
        gcTime: 0,
    });
};

export const useSessions = (size: number) =>
    useQuery({
        queryKey: [...key, 'sessions', size],
        queryFn: () => listSessions(size),
        placeholderData: keepPreviousData,
    });

export const useSpeakingTests = () =>
    useQuery({ queryKey: [...key, 'tests'], queryFn: listSpeakingTests });

export const useSpeakingTest = (id: string) =>
    useQuery({ queryKey: [...key, 'tests', id], queryFn: () => getTest(id) });

/** Pictures come with links that work for an hour. */
export const useExaminers = () =>
    useQuery({
        queryKey: [...key, 'examiners'],
        queryFn: listExaminers,
        staleTime: 30 * 60_000,
    });

/**
 * Whether the room is open to this person. Undefined until it is known. The server also counts who is
 * on which page, by the names of the site.
 */
export const useRoomOpen = (page: '/home' | '/speaking') =>
    useQuery({
        queryKey: ['pulse', page],
        queryFn: () => sendPulse(page),
        select: ({ features }) => features.includes('SPEAKING_ROOM'),
        retry: false,
    }).data;

/** What the plan allows. Plans without whole sessions have one part to try. */
export function useSpeakingUses() {
    const plan = useQuery({ queryKey: planKey, queryFn: getPlan });
    const find = (feature: string) =>
        plan.data?.features.find((one) => one.feature === feature);
    const live = find('AI_SPEAKING_LIVE');
    const trying = !!plan.data && (live?.status ?? 'LOCKED') === 'LOCKED';
    const uses = trying ? find('AI_SPEAKING_TRIAL') : live;
    return {
        known: !!plan.data,
        planName: plan.data?.planName ?? '',
        trying,
        status: uses?.status ?? 'LOCKED',
        left: uses ? Math.max(0, uses.quota - uses.used) + uses.bonus : 0,
        resetsAt: uses?.resetsAt ?? null,
        error: plan.error,
        refetch: plan.refetch,
    };
}

/** Reads again what a session changes: the uses, the list and the session itself. */
export function useRefreshSpeaking() {
    const queries = useQueryClient();
    return () => {
        void queries.invalidateQueries({ queryKey: planKey });
        void queries.invalidateQueries({ queryKey: [...key, 'sessions'] });
        void queries.invalidateQueries({ queryKey: [...key, 'session'] });
    };
}

export const openRoom = (id: string) =>
    router.push({ pathname: '/speaking/[id]/room', params: { id } });

export function useStartSession() {
    const refresh = useRefreshSpeaking();
    return useMutation({
        mutationFn: startSession,
        onSuccess: ({ id }) => openRoom(id),
        onSettled: refresh,
    });
}

export function useGradeAgain(id: string) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: () => gradeAgain(id),
        onSuccess: (session) => queries.setQueryData(sessionKey(id), session),
    });
}

export function useDeleteRecordings(id: string) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: () => deleteRecordings(id),
        onSuccess: () => queries.resetQueries({ queryKey: sessionKey(id) }),
    });
}
