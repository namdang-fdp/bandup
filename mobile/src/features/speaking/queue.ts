import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../../../frontend/src/lib/api/errors';
import { connectLive } from '~/lib/live';
import { createStore, useStore } from '~/lib/store';
import {
    cancelSession,
    getSession,
    getTest,
    getTurn,
    joinQueue,
    startSession,
    type Session,
    type Turn,
} from './api';
import { openRoom, useRefreshSpeaking } from './hooks';

const turnKey = ['speaking', 'queue'];

/** My place in the queue. Null without one. Frames tell what is new, asking again is for lost ones. */
export const useTurn = () =>
    useQuery({
        queryKey: turnKey,
        queryFn: getTurn,
        refetchInterval: ({ state }) => (state.data ? 20_000 : false),
    });

/** Why somebody lost their turn. LOST when nobody could say it. */
export type Exit = 'MISSED' | 'ABSENT' | 'BUSY' | 'CLOSED' | 'LOST';
/** The last turn that was lost, until the learner tries again. */
const lastOut = createStore<{ sessionId: string; reason: Exit } | null>(null);

/** Milliseconds the clock of the server is ahead of the phone. */
const offset = createStore(0);

/** Whole seconds until the place goes to somebody else, by the clock of the server. */
export function useSecondsLeft(until: string | null) {
    const ahead = useStore(offset);
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(timer);
    }, []);
    return until
        ? Math.max(0, Math.ceil((Date.parse(until) - now - ahead) / 1000))
        : 0;
}

/**
 * Keeps the place while the learner goes from page to page: Spring gives it away when nobody is
 * connected for a while. Calls them when it is their turn.
 */
export function useQueueLive() {
    const t = useTranslations('app.speaking');
    const queries = useQueryClient();
    const path = usePathname();
    const { data: turn } = useTurn();
    const sessionId = turn?.sessionId;
    const called = turn?.state === 'CALLED';

    useEffect(() => {
        if (!sessionId) return;
        const set = (next: Turn | null) => {
            void queries.cancelQueries({ queryKey: turnKey });
            queries.setQueryData(turnKey, next);
        };
        return connectLive(
            `speaking-queue:${sessionId}`,
            ({ type, reason, now, data }) => {
                if (type === 'beat' && now)
                    offset.set(Date.parse(now) - Date.now());
                // Whatever happened while the line was down.
                if (type === 'joined')
                    void queries.invalidateQueries({ queryKey: turnKey });
                if (type !== 'speaking-queue') return;
                const next = data as Turn | { sessionId: string; state: 'OUT' };
                if (next.state !== 'OUT') return set(next);
                if (next.sessionId !== sessionId) return;
                if (reason !== 'ENTERED' && reason !== 'LEFT')
                    lastOut.set({ sessionId, reason: reason as Exit });
                set(null);
            },
        );
    }, [sessionId, queries]);

    // Gone without a word: the line was down when it was said.
    const before = useRef<string>(undefined);
    useEffect(() => {
        const last = before.current;
        before.current = sessionId;
        if (!last || last === sessionId || lastOut.get()) return;
        getSession(last).then(
            ({ status, endReason }) => {
                if (status !== 'FAILED') return;
                if (endReason === 'EXPIRED' || endReason === 'BUSY')
                    lastOut.set({
                        sessionId: last,
                        reason: endReason === 'BUSY' ? 'BUSY' : 'LOST',
                    });
            },
            () => {},
        );
    }, [sessionId]);

    // Whoever gets a place at once is on their way already, and in the room the page itself tells it.
    const waited = useRef(false);
    const call = useEffectEvent((id: string) => {
        if (path === `/speaking/${id}/room`) return;
        Alert.alert(t('turn'), undefined, [
            { text: t('enter'), onPress: () => openRoom(id) },
        ]);
    });
    useEffect(() => {
        if (!sessionId) waited.current = false;
        else if (!called) waited.current = true;
        else if (waited.current) {
            waited.current = false;
            call(sessionId);
        }
    }, [sessionId, called]);
}

const codeOf = (error: unknown) =>
    error instanceof ApiError ? error.code : undefined;

/** Spring hears a moment after the phone that the room was busy. */
const untilSpringKnows = 1_500;

/**
 * A place in the room for one session, like queue/use-place.ts of the site. Asks for it as soon as
 * the page opens; when one is free the learner never sees the queue.
 */
export function usePlace(session: Session) {
    const queries = useQueryClient();
    const { data } = useTurn();
    const turn = data?.sessionId === session.id ? data : null;
    const out = useStore(lastOut);
    const [inside, setInside] = useState(session.status === 'LIVE');
    const [over, setOver] = useState<Exit | null>(null);
    /** The room was full after all. */
    const turnedAway = useRef(false);

    const { mutate, isPending, error } = useMutation({
        mutationFn: (usePass: boolean) => joinQueue(session.id, usePass),
        retry: (count, failure) =>
            turnedAway.current &&
            codeOf(failure) === 'SPEAKING_RUNNING' &&
            count < 8,
        retryDelay: untilSpringKnows,
        onMutate: () => queries.cancelQueries({ queryKey: turnKey }),
        onSuccess: (mine) => {
            queries.setQueryData(turnKey, mine);
            if (mine.state === 'CALLED') setInside(true);
        },
        onError: (failure) => {
            const code = codeOf(failure);
            if (code === 'SPEAKING_RUNNING') setInside(true);
            if (code === 'SESSION_OVER')
                setOver(turnedAway.current ? 'BUSY' : 'LOST');
            if (code === 'SPEAKING_UNAVAILABLE') setOver('CLOSED');
        },
    });
    const asked = useRef(false);
    useEffect(() => {
        if (asked.current || inside) return;
        asked.current = true;
        lastOut.set(null);
        mutate(false);
    }, [inside, mutate]);

    return {
        inside,
        turn,
        out: over ?? (out?.sessionId === session.id ? out.reason : null),
        /** Nothing is known yet. */
        asking: isPending && !turn,
        busy: isPending,
        error,
        enter: () => setInside(true),
        ask: (usePass: boolean) => mutate(usePass),
        /** The door stayed closed: back to the queue. */
        turnAway: (busy: boolean) => {
            turnedAway.current = busy;
            setInside(false);
            mutate(false);
        },
    };
}
export type Place = ReturnType<typeof usePlace>;

export function useLeaveQueue() {
    const queries = useQueryClient();
    const refresh = useRefreshSpeaking();
    return useMutation({
        mutationFn: cancelSession,
        onSuccess: () => {
            queries.setQueryData(turnKey, null);
            router.back();
        },
        onSettled: refresh,
    });
}

/** The same session once more, at the end of the queue. The old one is over. */
export function useQueueAgain() {
    const refresh = useRefreshSpeaking();
    return useMutation({
        mutationFn: async (old: Session) => {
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
            lastOut.set(null);
            router.replace({ pathname: '/speaking/[id]/room', params: { id } });
        },
        onSettled: refresh,
    });
}
