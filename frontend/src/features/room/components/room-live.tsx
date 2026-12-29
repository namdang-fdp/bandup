'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { notificationsKey } from '@/lib/notifications/use-unread';
import { featuresKey, useRoomFeatures } from '@/lib/rooms/use-room-features';
import type { CallSource } from '../api/call';
import type { Message } from '../api/chat';
import type { Timer } from '../api/study';
import { callSession } from '../call/session';
import { roomKeys, studyKeys } from '../hooks/keys';
import { useAmbience } from '../hooks/use-ambience';
import { useToast } from '../hooks/use-toast';
import { LiveSocket, type Frame } from '@/lib/live/live-socket';
import { useCallPreferences } from '../stores/call';
import { useRoomPreferences } from '../stores/room-preferences';
import { useLive, useRoomSession } from '../stores/room-session';
import { guessActivity, isTest } from '../utils/activity';
import { withMessage, type MessagePages } from '../utils/messages';
import { CallEngine } from './call-engine';
import { PhaseChime } from './phase-chime';
import { StillThere } from './still-there';

const topicOf = (roomId: string) => `room:${roomId}`;

/**
 * Keeps the learner in their room while they go from page to page: the connection, the sounds and
 * the bell at the end of a phase live here, above every page.
 */
export function RoomLive({ children }: { children: ReactNode }) {
    const { rooms, calls, reminded } = useRoomFeatures();
    useEffect(() => {
        void useRoomSession.persist.rehydrate();
        void useRoomPreferences.persist.rehydrate();
        void useCallPreferences.persist.rehydrate();
    }, []);
    return (
        <>
            {children}
            {rooms && <Connected calls={calls} reminded={reminded} />}
        </>
    );
}

function Connected({
    calls,
    reminded,
}: {
    calls: boolean;
    /** Waits for a reminder, wherever the learner is in BandUp. */
    reminded: boolean;
}) {
    const roomId = useRoomSession((session) => session.roomId);
    const alone = useRoomSession((session) => session.alone);
    // A test may play its own sound, and its page has no way to turn this one down.
    const quiet = isTest(usePathname());
    const studying = Boolean(roomId) || alone;
    useAmbience(studying && !quiet);
    if (!studying && !reminded) return null;
    return (
        <>
            <Connection roomId={roomId} />
            {calls && roomId && <CallEngine key={roomId} roomId={roomId} />}
            {studying && (
                <>
                    <PhaseChime roomId={roomId} />
                    <StillThere />
                </>
            )}
        </>
    );
}

function Connection({ roomId }: { roomId: string | null }) {
    const socket = useRef<LiveSocket>(null);
    const touched = useRef(true);
    const handle = useRef<(frame: Frame) => void>(null);
    const onFrame = useFrames(roomId);
    const state = useLive((live) => live.state);
    useEffect(() => {
        handle.current = onFrame;
    });

    useEffect(() => {
        const touch = () => (touched.current = true);
        const signs = ['pointerdown', 'pointermove', 'keydown', 'wheel'];
        signs.forEach((sign) =>
            window.addEventListener(sign, touch, { passive: true }),
        );
        const offsets: number[] = [];
        const live = new LiveSocket({
            url: `${location.origin.replace(/^http/, 'ws')}/api/v1/socket`,
            wasTouched: () => {
                const was = touched.current;
                touched.current = false;
                return was;
            },
            onState: (state) => useLive.setState({ state }),
            onFrame: (frame) => {
                if (frame.type === 'beat' && frame.now) {
                    // The quickest of the last answers is the most exact one.
                    offsets.push(Date.parse(frame.now) - Date.now());
                    if (offsets.length > 5) offsets.shift();
                    useLive.setState({ offset: Math.max(...offsets) });
                }
                handle.current?.(frame);
            },
        });
        socket.current = live;
        live.start();
        useLive.setState({
            send: (frame) => live.send(frame),
            reconnect: () => live.start(),
        });
        return () => {
            signs.forEach((sign) => window.removeEventListener(sign, touch));
            live.stop();
            useLive.setState({ typing: {}, send: () => {} });
        };
    }, []);

    useEffect(() => {
        if (!roomId) return;
        const topic = topicOf(roomId);
        socket.current?.join(topic);
        return () => socket.current?.leave(topic);
    }, [roomId]);

    useTellActivity(roomId, state === 'open');
    return null;
}

/** What each frame changes on the screen. */
function useFrames(roomId: string | null) {
    const queries = useQueryClient();
    const router = useRouter();
    const path = usePathname();
    const toast = useToast();
    const locale = useLocale();
    return ({ type, part, reason, data }: Frame) => {
        if (type === 'study')
            void queries.invalidateQueries({ queryKey: studyKeys.now });
        // Its own timer sleeps with the page, frames wake it up.
        if (type === 'beat') void callSession.beat();
        if (type === 'call-ended') {
            const { seatId, reason } = data as Record<string, string>;
            callSession.ended(seatId, reason);
        }
        if (type === 'call-silenced') {
            const { source } = data as { source: CallSource };
            void callSession.turnOff(source);
            toast.tell(`silenced${source}`);
        }
        if (type === 'reminder') {
            const { title, roomName, startsAt } = data as Record<
                string,
                string
            >;
            toast.success('reminder', {
                title,
                room: roomName,
                time: new Date(startsAt).toLocaleTimeString(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                }),
            });
            void queries.invalidateQueries({ queryKey: featuresKey });
            void queries.invalidateQueries({ queryKey: [notificationsKey] });
        }
        if (!roomId) return;
        const refresh = (queryKey: string[]) =>
            void queries.invalidateQueries({ queryKey });
        switch (type) {
            case 'joined':
                // Whatever happened while the line was down.
                refresh(roomKeys.room(roomId));
                refresh(studyKeys.now);
                break;
            case 'changed':
                refresh([...roomKeys.room(roomId), part!]);
                if (part === 'TIMER') refresh(studyKeys.now);
                break;
            case 'message': {
                const message = data as Message;
                queries.setQueryData<MessagePages>(
                    roomKeys.messages(roomId),
                    (pages) => withMessage(pages, message),
                );
                refresh(roomKeys.lists);
                useLive.setState(({ typing }) => ({
                    typing: { ...typing, [message.userId]: 0 },
                }));
                break;
            }
            case 'typing':
                useLive.setState(({ typing }) => ({
                    typing: {
                        ...typing,
                        [(data as { userId: string }).userId]: Date.now(),
                    },
                }));
                break;
            case 'refused':
            case 'removed': {
                useRoomSession.getState().leave();
                const here = path === `/rooms/${roomId}`;
                if (here) router.push('/rooms');
                queries.removeQueries({ queryKey: roomKeys.room(roomId) });
                refresh(roomKeys.lists);
                refresh(studyKeys.now);
                if (reason === 'KICKED') toast.tell('kicked');
                else if (reason === 'BANNED') toast.tell('banned');
                else if (reason === 'CLOSED' || reason === 'IDLE')
                    toast.tell('closed');
                else if (reason === 'MODERATED') toast.tell('moderated');
                break;
            }
        }
    };
}

/** Tells the room what the learner is doing: what they chose, or what this page is for. */
function useTellActivity(roomId: string | null, open: boolean) {
    const path = usePathname();
    const queries = useQueryClient();
    const chosen = useRoomPreferences((preferences) => preferences.activity);
    useEffect(() => {
        if (!open || !roomId) return;
        let last: string | undefined;
        const tell = () => {
            const timer = queries.getQueryData<Timer>(roomKeys.timer(roomId));
            const resting =
                timer?.status === 'RUNNING' && timer.phase !== 'FOCUS';
            const activity =
                chosen === 'AUTO' ? guessActivity(path, resting) : chosen;
            if (activity === last) return;
            last = activity;
            useLive.getState().send({
                type: 'activity',
                topic: topicOf(roomId),
                activity: activity === 'HIDDEN' ? '' : activity,
            });
        };
        tell();
        // A break is an activity too.
        return queries.getQueryCache().subscribe(({ type, query }) => {
            if (
                type === 'updated' &&
                query.queryKey.at(-1) === 'TIMER' &&
                query.queryKey.includes(roomId)
            )
                tell();
        });
    }, [open, roomId, path, chosen, queries]);
}
