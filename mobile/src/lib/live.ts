import { AppState } from 'react-native';
import { jar } from './api/client';
import { serverUrl } from './config';

/** Frames Spring sends. `data` depends on the type. */
export type Frame = {
    type: string;
    topic?: string;
    reason?: string;
    now?: string;
    data?: unknown;
};

const signedOut = 4401;
const replaced = 4409;
const firstWait = 1_000;
const longestWait = 30_000;
/** Spring says something every 25 seconds, so after this the line is dead. */
const silence = 60_000;

/** The session goes along as a header, because Android's cookie store is not used. */
const open = () =>
    new (
        WebSocket as unknown as new (
            url: string,
            protocols: undefined,
            options: { headers: Record<string, string> },
        ) => WebSocket
    )(`${serverUrl.replace(/^http/, 'ws')}/api/v1/socket`, undefined, {
        headers: { origin: serverUrl, Cookie: jar.header() },
    });

/** Listens to one topic of Spring and comes back by itself, like lib/live of the site. */
export function connectLive(topic: string, onFrame: (frame: Frame) => void) {
    let socket: WebSocket | null = null;
    let tries = 0;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;

    function lost(code?: number) {
        clearTimeout(watchdog);
        socket = null;
        if (stopped || code === signedOut || code === replaced) return;
        // Everybody loses the connection at once when Spring restarts, so nobody waits the same.
        const wait = Math.min(longestWait, firstWait * 2 ** tries++);
        clearTimeout(retry);
        retry = setTimeout(connect, wait * (0.5 + Math.random()));
    }
    function watch() {
        clearTimeout(watchdog);
        watchdog = setTimeout(() => {
            const dead = socket;
            lost();
            dead?.close();
        }, silence);
    }
    function connect() {
        const mine = (socket = open());
        const say = (frame: object) => mine.send(JSON.stringify(frame));
        watch();
        mine.onopen = () => {
            if (mine === socket) say({ type: 'join', topic });
        };
        mine.onmessage = ({ data }) => {
            if (mine !== socket) return;
            watch();
            const frame = JSON.parse(String(data)) as Frame;
            if (frame.type === 'beat') {
                tries = 0;
                say({
                    type: 'beat',
                    active: AppState.currentState === 'active',
                });
            }
            onFrame(frame);
        };
        mine.onclose = ({ code }) => {
            if (mine === socket) lost(code);
        };
    }

    connect();
    const back = AppState.addEventListener('change', (state) => {
        if (state !== 'active' || socket || stopped) return;
        clearTimeout(retry);
        connect();
    });
    return () => {
        stopped = true;
        back.remove();
        clearTimeout(retry);
        clearTimeout(watchdog);
        const last = socket;
        socket = null;
        last?.close(1000);
    };
}
