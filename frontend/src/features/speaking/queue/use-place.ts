import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/errors';
import { joinQueue, type Session } from '../api/speaking';
import { forgetOut, turnKey, useLastOut, useTurn, type Exit } from './use-turn';

const codeOf = (error: unknown) =>
    error instanceof ApiError ? error.code : undefined;

/** Spring hears a moment after the browser that the room was busy. */
const UNTIL_SPRING_KNOWS = 1_500;

/**
 * A place in the room for one session. Asks for it as soon as the page opens; when one is free the
 * learner never sees the queue.
 */
export function usePlace(session: Session) {
    const queries = useQueryClient();
    const { data } = useTurn();
    const turn = data?.sessionId === session.id ? data : null;
    const [inside, setInside] = useState(session.status === 'LIVE');
    const [over, setOver] = useState<Exit | null>(null);
    /** The room was full after all. */
    const turnedAway = useRef(false);
    const lost = useLastOut(({ out }) =>
        out?.sessionId === session.id ? out.reason : null,
    );

    const { mutate, isPending, error } = useMutation({
        networkMode: 'always',
        mutationFn: ({ usePass }: { usePass: boolean }) =>
            joinQueue(session.id, usePass),
        retry: (count, failure) =>
            turnedAway.current &&
            codeOf(failure) === 'SPEAKING_RUNNING' &&
            count < 8,
        retryDelay: UNTIL_SPRING_KNOWS,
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
        forgetOut();
        mutate({ usePass: false });
    }, [inside, mutate]);

    return {
        inside,
        turn,
        out: over ?? lost,
        /** Nothing is known yet. */
        asking: isPending && !turn,
        busy: isPending,
        error,
        enter: () => setInside(true),
        ask: (usePass: boolean) => mutate({ usePass }),
        /** The door stayed closed: back to the queue. */
        turnAway: (busy: boolean) => {
            turnedAway.current = busy;
            setInside(false);
            mutate({ usePass: false });
        },
    };
}
export type Place = ReturnType<typeof usePlace>;
