import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { planKey } from '@/lib/billing/use-my-plan';
import { useLive } from '@/lib/live/live';
import {
    getSession,
    getTest,
    getTurn,
    startSession,
    type Turn,
} from '../api/speaking';

export const turnKey = ['speaking', 'queue'];

/** Frames tell what is new. Asking again is for those that got lost, also in a hidden tab. */
const AGAIN = 20_000;

/** My place in the queue. Null without one. */
export const useTurn = () =>
    useQuery({
        queryKey: turnKey,
        queryFn: getTurn,
        refetchInterval: ({ state }) => (state.data ? AGAIN : false),
        refetchIntervalInBackground: true,
    });

/** Why somebody lost their turn. LOST when nobody could say it. */
export type Exit = 'MISSED' | 'ABSENT' | 'BUSY' | 'CLOSED' | 'LOST';
type Out = Pick<Turn, 'sessionId' | 'examId'> & { reason: Exit };

/** The last turn that was lost, until the learner has read it. */
export const useLastOut = create<{ out: Out | null }>()(() => ({ out: null }));
export const forgetOut = () => useLastOut.setState({ out: null });

/** Where this turn leads. */
export const roomOf = ({
    sessionId,
    examId,
}: Pick<Turn, 'sessionId' | 'examId'>) =>
    examId ? `/mock-exams/${examId}/room` : `/speaking/${sessionId}/room`;

const everySecond = (tell: () => void) => {
    const timer = setInterval(tell, 250);
    return () => clearInterval(timer);
};

/** Whole seconds until the place goes to somebody else, by the clock of the server. */
export function useSecondsLeft(calledUntil: string | null) {
    const offset = useLive((live) => live.offset);
    return useSyncExternalStore(
        everySecond,
        () =>
            calledUntil
                ? Math.max(
                      0,
                      Math.ceil(
                          (Date.parse(calledUntil) - Date.now() - offset) /
                              1000,
                      ),
                  )
                : 0,
        () => 0,
    );
}

/** The same session once more, at the end of the queue. The old one is over. */
export function useQueueAgain() {
    const router = useRouter();
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: async (sessionId: string) => {
            const old = await getSession(sessionId);
            const { sections } = await getTest(old.testId);
            return startSession({
                testId: old.testId,
                sectionIds: old.complete
                    ? null
                    : sections
                          .filter(({ partCode }) =>
                              old.partCodes.includes(partCode),
                          )
                          .map(({ id }) => id),
                mode: old.mode,
                examinerId: old.examiner?.id ?? null,
                voice: old.voice,
                room: old.room,
            });
        },
        onSuccess: ({ id }) => {
            forgetOut();
            router.push(`/speaking/${id}/room`);
        },
        onSettled: () => void queries.invalidateQueries({ queryKey: planKey }),
    });
}
