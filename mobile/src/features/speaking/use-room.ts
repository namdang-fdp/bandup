import { setAudioModeAsync } from 'expo-audio';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
    soundFrame,
    type Say,
    type ServerMessage,
} from '../../../../frontend/src/features/speaking/room/protocol';
import {
    reduce,
    type RoomState,
} from '../../../../frontend/src/features/speaking/room/state';
import { ApiError } from '../../../../frontend/src/lib/api/errors';
import { serverUrl } from '~/lib/config';
import { getTicket } from './api';
import {
    connect,
    type Connection,
    type Line,
    type Trouble,
} from './connection';
import { useMicrophone } from './use-microphone';
import { speak, type Speech } from './voice';

const nameOf = ({ turn, take }: Say) => `${turn}.${take}`;

/** Android sends no page with it, so the origin that the room asks for is set here. */
const open = (protocol: string) =>
    new (
        WebSocket as unknown as new (
            url: string,
            protocol: string,
            options: { headers: Record<string, string> },
        ) => Line
    )(`${serverUrl.replace(/^http/, 'ws')}/ws/speaking`, protocol, {
        headers: { origin: serverUrl },
    });

/**
 * One visit to the speaking room, like hooks/use-room.ts of the site. ai-service decides what
 * happens: this plays what it says and sends what the learner answers.
 */
export function useRoom(
    sessionId: string,
    /** There was no place after all. True when the room itself said so. */
    onTurnedAway: (busy: boolean) => void,
) {
    const [state, setState] = useState<RoomState | null>(null);
    const [trouble, setTrouble] = useState<Trouble | null>(null);
    const [started, setStarted] = useState(false);
    const [muted, setMuted] = useState(false);
    const now = useRef<RoomState | null>(null);
    const connection = useRef<Connection | null>(null);
    /** The learner has started, with a microphone that works. */
    const begun = useRef(false);
    const silent = useRef(false);
    const speech = useRef<Speech | null>(null);
    /** The last line that was heard to its end. */
    const played = useRef('');

    const microphone = useMicrophone(
        (pcm) => {
            const { phase, turn } = now.current ?? {};
            if (phase === 'LISTENING' && turn && pcm.length && !silent.current)
                connection.current?.sendSound(soundFrame(turn, pcm));
        },
        () => {
            hush();
            // When practising, the clock waits until the learner is back.
            connection.current?.send({ type: 'hold', on: true });
        },
    );

    function hush() {
        speech.current?.stop();
        speech.current = null;
    }
    function play() {
        const line = now.current?.line;
        if (!begun.current || !line || now.current?.phase !== 'SAYING') return;
        hush();
        const done = () => {
            played.current = nameOf(line);
            speech.current = null;
            connection.current?.send({ type: 'played', turn: line.turn });
        };
        // It came again after a lost connection, and the answer to it may have been lost too.
        if (played.current === nameOf(line)) return done();
        speech.current = speak(line, done);
    }

    // The microphone holds the sound of the phone for the whole visit. A voice that asks for it too
    // would take it away.
    useEffect(() => {
        void setAudioModeAsync({ interruptionMode: 'mixWithOthers' });
        return () => void setAudioModeAsync({ interruptionMode: 'doNotMix' });
    }, []);

    const turnAway = useEffectEvent(onTurnedAway);
    const receive = useEffectEvent((message: ServerMessage) => {
        if (message.type === 'end' && message.reason === 'BUSY')
            return onTurnedAway(true);
        const next = reduce(now.current, message, performance.now());
        now.current = next;
        setState(next);
        if (message.type === 'say') play();
        if (message.type === 'end') {
            hush();
            microphone.close();
        }
        // A room that lost its page still waits for the start.
        if (message.type === 'sync' && begun.current)
            connection.current?.send({ type: 'ready' });
    });
    const leaveRoom = useEffectEvent(hush);
    useEffect(() => {
        const made = connect({
            open,
            ticket: () =>
                getTicket(sessionId).catch((error) => {
                    if (
                        error instanceof ApiError &&
                        error.code === 'NOT_YOUR_TURN'
                    )
                        turnAway(false);
                    throw error;
                }),
            onMessage: (message) => receive(message),
            onTrouble: setTrouble,
        });
        connection.current = made;
        return () => {
            made.close();
            connection.current = null;
            now.current = null;
            begun.current = false;
            leaveRoom();
        };
    }, [sessionId]);

    const tell = (type: 'begin' | 'done' | 'repeat' | 'explain') =>
        connection.current?.send({ type, turn: now.current?.turn ?? 0 });
    return {
        state,
        trouble,
        started,
        muted,
        microphone,
        async start() {
            if (begun.current || !(await microphone.start())) return;
            begun.current = true;
            setStarted(true);
            connection.current?.send({ type: 'ready' });
            // The first line may have come already, after a lost page.
            play();
        },
        /** After a call. The line that it cut off is said again. */
        async retryMic() {
            if (!(await microphone.start())) return;
            if (!silent.current)
                connection.current?.send({ type: 'hold', on: false });
            play();
        },
        begin: () => void tell('begin'),
        done: () => void tell('done'),
        repeat: () => void tell('repeat'),
        explain: () => void tell('explain'),
        /** Enough of this line: the learner has read it already. */
        skip() {
            const line = now.current?.line;
            if (now.current?.phase !== 'SAYING' || !line) return;
            hush();
            played.current = nameOf(line);
            connection.current?.send({ type: 'played', turn: line.turn });
        },
        /** When practising, the clock of the answer waits for the microphone. */
        mute(on: boolean) {
            silent.current = on;
            setMuted(on);
            connection.current?.send({ type: 'hold', on });
        },
        /** False without a connection: then nobody will answer, and the room closes by itself. */
        leave: () => connection.current?.send({ type: 'leave' }) ?? false,
    };
}
export type RoomControls = ReturnType<typeof useRoom>;
