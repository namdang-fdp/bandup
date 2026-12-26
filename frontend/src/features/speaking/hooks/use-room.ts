import { useCallback, useEffect, useRef, useState } from 'react';
import { getTicket } from '../api/speaking';
import { connect, type Connection, type Trouble } from '../room/connection';
import {
    MicError,
    openMicrophone,
    type Microphone,
    type MicProblem,
} from '../room/microphone';
import { soundFrame } from '../room/protocol';
import { reduce, type RoomState } from '../room/state';
import { speak, type Speech } from '../room/voice';
import type { Cue, Mood } from '../stage/examiner';
import { planSpeech, silentPlan, type SpeechPlan } from '../stage/speech';

const moods: Record<RoomState['phase'], Mood> = {
    WAITING: 'waiting',
    THINKING: 'thinking',
    SAYING: 'speaking',
    PREPARING: 'writing',
    LISTENING: 'listening',
    ENDED: 'waiting',
};

/**
 * One visit to the speaking room. ai-service decides what happens: this plays what it says and sends
 * what the learner answers.
 */
export function useRoom(sessionId: string) {
    const [state, setState] = useState<RoomState | null>(null);
    const [trouble, setTrouble] = useState<Trouble | null>(null);
    const [micProblem, setMicProblem] = useState<MicProblem | null>(null);
    /** The learner has pressed start: sound may play and the microphone is on. */
    const [started, setStarted] = useState(false);

    const now = useRef<RoomState | null>(null);
    const connection = useRef<Connection | null>(null);
    /** The learner has started, with a microphone that works. */
    const begun = useRef(false);
    const context = useRef<AudioContext | null>(null);
    const microphone = useRef<Microphone | null>(null);
    const speech = useRef<{ speech: Speech; plan: SpeechPlan } | null>(null);
    /** The last line that was heard to its end. */
    const played = useRef(0);

    const play = useCallback(() => {
        const line = now.current?.line;
        if (!begun.current || !context.current || !line) return;
        if (now.current?.phase !== 'SAYING') return;
        speech.current?.speech.stop();
        speech.current = null;
        const done = () => {
            played.current = line.turn;
            connection.current?.send({ type: 'played', turn: line.turn });
        };
        // It came again after a lost connection, and the answer to it may have been lost too.
        if (played.current === line.turn) return done();
        speech.current = {
            speech: speak(context.current, line, done),
            plan: planSpeech(line.words, line.text),
        };
    }, []);

    useEffect(() => {
        const made = connect({
            ticket: () => getTicket(sessionId),
            onMessage(message) {
                const next = reduce(now.current, message, performance.now());
                now.current = next;
                setState(next);
                if (message.type === 'say') play();
                if (message.type === 'end') speech.current?.speech.stop();
                // A room that lost its page still waits for the start.
                if (message.type === 'sync' && begun.current)
                    made.send({ type: 'ready' });
            },
            onTrouble: setTrouble,
        });
        connection.current = made;
        return () => {
            made.close();
            connection.current = null;
            now.current = null;
            speech.current?.speech.stop();
            speech.current = null;
            microphone.current?.close();
            microphone.current = null;
            void context.current?.close();
            context.current = null;
            begun.current = false;
        };
    }, [sessionId, play]);

    /** Whether the microphone is open now. */
    const listen = useCallback(async () => {
        setMicProblem(null);
        try {
            microphone.current?.close();
            const mic = await openMicrophone(context.current!);
            // The page was left while the browser was asking.
            if (!context.current) {
                mic.close();
                return false;
            }
            microphone.current = mic;
            mic.listen(
                (pcm) => {
                    const { phase, turn } = now.current ?? {};
                    if (phase === 'LISTENING' && turn && pcm.length)
                        connection.current?.sendSound(soundFrame(turn, pcm));
                },
                () => setMicProblem('lost'),
            );
            return true;
        } catch (error) {
            setMicProblem(error instanceof MicError ? error.problem : 'failed');
            return false;
        }
    }, []);

    /** Called in a click: browsers allow no sound otherwise. */
    const start = useCallback(async () => {
        if (context.current) return;
        const made = new AudioContext();
        context.current = made;
        await made.resume();
        const open = await listen();
        if (context.current !== made) return;
        if (!open) {
            // No time runs before the learner can answer.
            context.current = null;
            return made.close();
        }
        begun.current = true;
        setStarted(true);
        connection.current?.send({ type: 'ready' });
        // The first line may have come already, after a lost page.
        play();
    }, [listen, play]);

    const turn = state?.turn ?? 0;
    const tell = useCallback(
        (type: 'begin' | 'done') => connection.current?.send({ type, turn }),
        [turn],
    );
    /** False without a connection: then nobody will answer, and the room closes by itself. */
    const leave = useCallback(
        () => connection.current?.send({ type: 'leave' }) ?? false,
        [],
    );

    /** What the examiner does in this moment. Asked by the stage in every frame. */
    const cue = useCallback((): Cue => {
        const room = now.current;
        const line = speech.current;
        return {
            mood: room ? moods[room.phase] : 'waiting',
            line:
                room?.phase === 'SAYING' && line
                    ? {
                          clock: line.speech.clock,
                          loudness: line.speech.loudness,
                          visemes: room.line?.visemes ?? [],
                          plan: line.plan ?? silentPlan,
                      }
                    : undefined,
            learner: () => microphone.current?.level() ?? 0,
        };
    }, []);
    const level = useCallback(() => microphone.current?.level() ?? 0, []);

    return {
        state,
        trouble,
        micProblem,
        started,
        start,
        retryMic: listen,
        begin: useCallback(() => tell('begin'), [tell]),
        done: useCallback(() => tell('done'), [tell]),
        leave,
        cue,
        level,
    };
}
export type RoomControls = ReturnType<typeof useRoom>;
