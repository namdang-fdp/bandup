import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api/errors';
import { useLive } from '@/lib/live/live';
import * as api from '../api/study';
import { useRoomSession } from '../stores/room-session';
import { readClock } from '../utils/clock';
import { roomKeys, studyKeys } from './keys';
import { useToast } from './use-toast';

export const useStudy = (enabled = true) =>
    useQuery({ queryKey: studyKeys.now, queryFn: api.getStudy, enabled });

export const useRoomTimer = (roomId: string) =>
    useQuery({
        queryKey: roomKeys.timer(roomId),
        queryFn: () => api.getTimer(roomId),
    });

const moved = (error: unknown) =>
    error instanceof ApiError && error.code === 'TIMER_MOVED';

/** The buttons of a room's clock, or of the own one without a room. */
export function useTimerActions(roomId: string | null) {
    const queries = useQueryClient();
    const toast = useToast();
    const show = (answer: api.Timer | api.Study) => {
        if ('timer' in answer) {
            queries.setQueryData(studyKeys.now, answer);
            useRoomSession.getState().setAlone(answer.session?.roomId === null);
        } else {
            queries.setQueryData(roomKeys.timer(roomId!), answer);
            void queries.invalidateQueries({ queryKey: studyKeys.now });
        }
    };
    const press = useMutation({
        mutationFn: ({
            action,
            version,
        }: {
            action: api.TimerAction;
            version: number;
        }): Promise<api.Timer | api.Study> =>
            roomId
                ? api.pressTimer(roomId, action, version)
                : api.pressAlone(action, version),
        onSuccess: show,
        onError: (error) => {
            // Somebody else was faster. The clock that comes now says it all.
            if (!moved(error)) toast.error(error);
            void queries.invalidateQueries({
                queryKey: roomId ? roomKeys.timer(roomId) : studyKeys.now,
            });
        },
    });
    const configure = useMutation({
        mutationFn: (
            settings: api.TimerSettings,
        ): Promise<api.Timer | api.Study> =>
            roomId ? api.setTimer(roomId, settings) : api.setAlone(settings),
        onSuccess: show,
    });
    return { press, configure };
}

/** Counts between the server's answers, by the server's clock. */
export function useClock(timer: api.Timer) {
    const offset = useLive((live) => live.offset);
    const [now, setNow] = useState(() => Date.now());
    const running = timer.status === 'RUNNING';
    useEffect(() => {
        if (!running) return;
        const tick = () => setNow(Date.now());
        tick();
        const interval = setInterval(tick, 250);
        return () => clearInterval(interval);
    }, [running, timer]);
    return readClock(timer, now + offset);
}
