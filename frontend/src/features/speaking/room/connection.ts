import { ApiError } from '@/lib/api/errors';
import {
    closes,
    SUBPROTOCOL,
    type ClientMessage,
    type ServerMessage,
} from './protocol';

export type Trouble =
    /** Trying to come back. The room waits for a minute. */
    | 'lost'
    /** Opened in another tab, where it goes on. */
    | 'replaced'
    /** The session is over, or cannot be reached any more. */
    | 'gone';

/** The room of a session stays where it was opened, also while a release moves the rest. */
type Pass = { ticket: string; path?: string };

type Options = {
    /** Works once, so every try needs a new one. */
    ticket: () => Promise<Pass>;
    onMessage: (message: ServerMessage) => void;
    /** Null when everything works. */
    onTrouble: (trouble: Trouble | null) => void;
    open?: (url: string, protocol: string) => WebSocket;
};

/** Milliseconds. The room closes after 60 seconds without anybody. */
const GIVE_UP = 55_000;
const PING = 20_000;
const FIRST_WAIT = 500;
const LONGEST_WAIT = 5_000;

const address = (path = '/ws/speaking') =>
    `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;

/** Keeps one session connected: a lost connection is opened again with a new ticket. */
export function connect({ ticket, onMessage, onTrouble, open }: Options) {
    let socket: WebSocket | null = null;
    let closed = false;
    /** The room has said that it is over. */
    let ended = false;
    let lostAt: number | null = null;
    let wait = FIRST_WAIT;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pings = setInterval(() => send({ type: 'ping' }), PING);

    const ready = () => socket?.readyState === WebSocket.OPEN;
    /** False when there is no connection now, so the message is lost. */
    function send(message: ClientMessage) {
        if (!ready()) return false;
        socket!.send(JSON.stringify(message));
        return true;
    }

    function stop(trouble?: Trouble) {
        if (closed) return;
        closed = true;
        clearInterval(pings);
        clearTimeout(timer);
        window.removeEventListener('online', now);
        socket?.close(1000);
        if (trouble) onTrouble(trouble);
    }

    function again() {
        if (closed || ended) return;
        lostAt ??= performance.now();
        if (performance.now() - lostAt > GIVE_UP) return stop('gone');
        onTrouble('lost');
        clearTimeout(timer);
        timer = setTimeout(enter, wait);
        wait = Math.min(wait * 2, LONGEST_WAIT);
    }
    /** The network is back: do not wait for the timer. */
    function now() {
        if (lostAt === null || ready()) return;
        wait = FIRST_WAIT;
        clearTimeout(timer);
        void enter();
    }

    async function enter() {
        let pass: Pass;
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
        const line = (
            open ?? ((url, protocol) => new WebSocket(url, protocol))
        )(address(pass.path), SUBPROTOCOL);
        socket = line;
        line.onopen = () =>
            line.send(JSON.stringify({ type: 'join', ticket: pass.ticket }));
        line.onmessage = ({ data }: MessageEvent<string>) => {
            if (socket !== line || closed) return;
            const message = JSON.parse(data) as ServerMessage;
            if (message.type === 'sync') {
                lostAt = null;
                wait = FIRST_WAIT;
                onTrouble(null);
            }
            if (message.type === 'end') ended = true;
            onMessage(message);
        };
        line.onclose = ({ code }) => {
            if (socket !== line || closed) return;
            if (ended) return stop();
            if (code === closes.replaced) return stop('replaced');
            again();
        };
    }

    window.addEventListener('online', now);
    void enter();
    return {
        send,
        /** False when it could not be sent, so the piece is lost. */
        sendSound(frame: ArrayBuffer) {
            // More than two seconds wait in the browser: the network is too slow for all of it.
            if (!ready() || socket!.bufferedAmount > 64_000) return false;
            socket!.send(frame);
            return true;
        },
        close: () => stop(),
    };
}
export type Connection = ReturnType<typeof connect>;
