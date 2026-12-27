import type {
    EndReason,
    PartState,
    Phase,
    Say,
    ServerMessage,
} from './protocol';

/** One line of the examiner, and what the learner said to it. */
export type Exchange = {
    turn: number;
    take: number;
    text: string;
    heard: string;
};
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
    /** The clock of the answer stands still. */
    held: boolean;
    /** Everything since this page was opened, in order. */
    talk: Exchange[];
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
    held: false,
    talk: [],
    reason: null,
};

/** The room after one more message. Null before the first one, which holds everything. */
export function reduce(
    state: RoomState | null,
    message: ServerMessage,
    now: number,
): RoomState | null {
    if (message.type === 'sync') {
        const { mode, phase, turn, parts, part, left, phaseLeft, held } =
            message;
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
            held,
            talk: state?.talk ?? [],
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
        held: false,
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
            const { turn, take, text, seconds, audio, visemes, words } =
                message;
            const last = state.talk.at(-1);
            // A question that is only repeated stands there already.
            const known = last?.turn === turn && last.text === text;
            return {
                ...enter('SAYING'),
                turn,
                line: { turn, take, text, seconds, audio, visemes, words },
                heard: state.turn === turn ? state.heard : '',
                talk: known
                    ? state.talk
                    : [...state.talk, { turn, take, text, heard: '' }],
            };
        }
        case 'prepare':
            return enter('PREPARING', message.left);
        case 'listen':
            return enter('LISTENING', message.left);
        case 'think':
        case 'over':
            return enter('THINKING');
        case 'held':
            return {
                ...state,
                held: message.on,
                ends: {
                    ...state.ends,
                    // It stands still, so there is no moment when it ends.
                    phase: message.on ? null : after(message.left, now),
                    silence: null,
                },
            };
        case 'heard':
            return message.turn === state.turn
                ? {
                      ...state,
                      heard: message.text,
                      talk: state.talk.map((item, i) =>
                          i === state.talk.length - 1
                              ? { ...item, heard: message.text }
                              : item,
                      ),
                  }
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
