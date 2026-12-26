import type {
    EndReason,
    PartState,
    Phase,
    Say,
    ServerMessage,
} from './protocol';

export type RoomState = {
    mode: 'PRACTICE' | 'EXAM';
    phase: Phase;
    turn: number;
    parts: { number: number; code: string }[];
    part: PartState | null;
    /** Moments of performance.now(), or null while no clock runs. */
    ends: {
        session: number | null;
        part: number | null;
        phase: number | null;
        /** The next question comes then, if nobody speaks. */
        silence: number | null;
    };
    /** What the examiner said last. */
    line: Say | null;
    /** What was understood of the answer so far. Only when practising. */
    heard: string;
    reason: EndReason | null;
};

const after = (seconds: number | null, now: number) =>
    seconds === null ? null : now + seconds * 1000;

const nowhere: RoomState = {
    mode: 'PRACTICE',
    phase: 'ENDED',
    turn: 0,
    parts: [],
    part: null,
    ends: { session: null, part: null, phase: null, silence: null },
    line: null,
    heard: '',
    reason: null,
};

/** The room after one more message. Null before the first one, which holds everything. */
export function reduce(
    state: RoomState | null,
    message: ServerMessage,
    now: number,
): RoomState | null {
    if (message.type === 'sync') {
        const { mode, phase, turn, parts, part, left, phaseLeft } = message;
        return {
            mode,
            phase,
            turn,
            parts,
            part,
            ends: {
                session: after(left, now),
                part: after(part?.left ?? null, now),
                phase: after(phaseLeft, now),
                silence: null,
            },
            // After a lost connection the question is still on the screen.
            line: state?.line ?? null,
            heard: state?.turn === turn ? state.heard : '',
            reason: null,
        };
    }
    // Turned away at the door, because the room is full or the session is over.
    if (!state && message.type === 'end')
        return { ...nowhere, reason: message.reason };
    if (!state) return null;
    const enter = (phase: Phase, left: number | null = null): RoomState => ({
        ...state,
        phase,
        ends: { ...state.ends, phase: after(left, now), silence: null },
    });
    switch (message.type) {
        case 'part':
            return {
                ...enter('THINKING'),
                part: message.part,
                ends: {
                    session: after(message.left, now),
                    part: after(message.part.left, now),
                    phase: null,
                    silence: null,
                },
            };
        case 'say': {
            const { turn, text, seconds, audio, visemes, words } = message;
            return {
                ...enter('SAYING'),
                turn,
                line: { turn, text, seconds, audio, visemes, words },
                heard: '',
            };
        }
        case 'prepare':
            return enter('PREPARING', message.left);
        case 'listen':
            return enter('LISTENING', message.left);
        case 'over':
            return enter('THINKING');
        case 'heard':
            return message.turn === state.turn
                ? { ...state, heard: message.text }
                : state;
        case 'silence':
            return {
                ...state,
                ends: { ...state.ends, silence: after(message.left, now) },
            };
        case 'end':
            return { ...enter('ENDED'), reason: message.reason };
        default:
            // A newer server may say more than this page understands.
            return state;
    }
}
