import { ApiError } from '../../../../frontend/src/lib/api/errors';
import {
    closes,
    SUBPROTOCOL,
    type ClientMessage,
    type ServerMessage,
} from '../../../../frontend/src/features/speaking/room/protocol';

// Like room/connection.ts of the site, without the browser.

export type Trouble =
    /** Trying to come back. The room waits for a minute. */
    | 'lost'
    /** Opened somewhere else, where it goes on. */
    | 'replaced'
    /** The session is over, or cannot be reached any more. */
    | 'gone';

/** The part of a socket that is used, so tests need no phone. */
export type Line = {
    readyState: number;
    send(data: string | ArrayBuffer): void;
    close(code?: number): void;
    onopen: (() => void) | null;
    onmessage: ((event: { data?: unknown }) => void) | null;
    onclose: ((event: { code?: number }) => void) | null;
};
type Options = {
    /** Works once, so every try needs a new one. */
    ticket: () => Promise<string>;
    open: (protocol: string) => Line;
    onMessage: (message: ServerMessage) => void;
    /** Null when everything works. */
    onTrouble: (trouble: Trouble | null) => void;
};

const isOpen = 1;
/** Milliseconds. The room closes after 60 seconds without anybody. */
const giveUp = 55_000;
const pingEvery = 20_000;
const firstWait = 500;
const longestWait = 5_000;

/** Keeps one session connected: a lost connection is opened again with a new ticket. */
export function connect({ ticket, open, onMessage, onTrouble }: Options) {
    let line: Line | null = null;
    let closed = false;
    /** The room has said that it is over. */
    let ended = false;
    let lostAt: number | null = null;
    let wait = firstWait;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pings = setInterval(() => send({ type: 'ping' }), pingEvery);

    const ready = () => line?.readyState === isOpen;
    /** False when there is no connection now, so the message is lost. */
    function send(message: ClientMessage) {
        if (!ready()) return false;
        line!.send(JSON.stringify(message));
        return true;
    }

    function stop(trouble?: Trouble) {
        if (closed) return;
        closed = true;
        clearInterval(pings);
        clearTimeout(timer);
        line?.close(1000);
        if (trouble) onTrouble(trouble);
    }

    function again() {
        if (closed || ended) return;
        lostAt ??= Date.now();
        if (Date.now() - lostAt > giveUp) return stop('gone');
        onTrouble('lost');
        clearTimeout(timer);
        timer = setTimeout(() => void enter(), wait);
        wait = Math.min(wait * 2, longestWait);
    }

    async function enter() {
        let pass: string;
        try {
            pass = await ticket();
        } catch (error) {
            // Without an answer, or with one that may be another a moment later, it tries again.
            const final =
                error instanceof ApiError &&
                [401, 403, 404, 409].includes(error.status ?? 0);
            return final ? stop('gone') : again();
        }
        if (closed) return;
        const mine = open(SUBPROTOCOL);
        line = mine;
        mine.onopen = () =>
            mine.send(JSON.stringify({ type: 'join', ticket: pass }));
        mine.onmessage = ({ data }) => {
            if (line !== mine || closed) return;
            const message = JSON.parse(String(data)) as ServerMessage;
            if (message.type === 'sync') {
                lostAt = null;
                wait = firstWait;
                onTrouble(null);
            }
            if (message.type === 'end') ended = true;
            onMessage(message);
        };
        mine.onclose = ({ code }) => {
            if (line !== mine || closed) return;
            if (ended) return stop();
            if (code === closes.replaced) return stop('replaced');
            again();
        };
    }

    void enter();
    return {
        send,
        /** False when it could not be sent, so the piece is lost. */
        sendSound(frame: ArrayBuffer) {
            if (!ready()) return false;
            line!.send(frame);
            return true;
        },
        close: () => stop(),
    };
}
export type Connection = ReturnType<typeof connect>;
