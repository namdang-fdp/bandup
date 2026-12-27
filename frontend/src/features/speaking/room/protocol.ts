import type { Viseme } from '../stage/lips';
import type { Word } from '../stage/speech';

/** What ai-service and the browser say to each other. The other side is room/protocol.py. */
export const SUBPROTOCOL = 'bandup.speaking.v1';

export type Phase =
    'WAITING' | 'THINKING' | 'SAYING' | 'PREPARING' | 'LISTENING' | 'ENDED';
export type EndReason =
    | 'COMPLETED'
    | 'TIME_UP'
    | 'LEFT'
    | 'DISCONNECTED'
    | 'REVOKED'
    | 'BUSY'
    | 'FAILED';
export type Card = {
    title: string;
    text: string;
    options: string[];
    ideas: string[];
};
export type PartState = {
    number: number;
    code: string;
    /** Seconds, or null when this part has no clock. */
    left: number | null;
    card: Card | null;
};
export type Say = {
    turn: number;
    /** 1, then higher when the examiner repeats or explains the question of this turn. */
    take: number;
    text: string;
    seconds: number;
    /** MP3 in base64. Null when no voice came: then the text has to do. */
    audio: string | null;
    visemes: Viseme[];
    words: Word[];
};

type Body =
    | {
          type: 'sync';
          mode: 'PRACTICE' | 'EXAM';
          phase: Phase;
          phaseLeft: number | null;
          turn: number;
          left: number | null;
          seconds: number;
          held: boolean;
          parts: { number: number; code: string }[];
          part: PartState | null;
      }
    | { type: 'part'; part: PartState; left: number | null }
    | ({ type: 'say' } & Say)
    | { type: 'prepare'; turn: number; left: number }
    | { type: 'listen'; turn: number; left: number }
    /** Looks for easier words. */
    | { type: 'think'; turn: number }
    /** The clock of the answer stands still, or goes on. */
    | { type: 'held'; turn: number; on: boolean; left: number | null }
    | { type: 'heard'; turn: number; text: string }
    | { type: 'silence'; turn: number; left: number | null }
    | { type: 'over'; turn: number }
    | { type: 'end'; reason: EndReason };
export type ServerMessage = { seq: number } & Body;

export type ClientMessage =
    | { type: 'join'; ticket: string }
    | { type: 'ready' | 'leave' | 'ping' }
    | {
          type: 'played' | 'begin' | 'done' | 'repeat' | 'explain';
          turn: number;
      }
    | { type: 'hold'; on: boolean };

export const closes = {
    protocol: 4000,
    replaced: 4001,
    refused: 4003,
    revoked: 4004,
    busy: 4009,
    failed: 4011,
} as const;

/** One piece of an answer: the number of the turn, then the sound. */
export function soundFrame(turn: number, pcm: Int16Array) {
    const frame = new DataView(new ArrayBuffer(4 + pcm.length * 2));
    frame.setUint32(0, turn);
    pcm.forEach((sample, i) => frame.setInt16(4 + i * 2, sample, true));
    return frame.buffer;
}
