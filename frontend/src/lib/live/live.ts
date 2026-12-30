import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { LiveSocket, type Frame, type LiveState } from './live-socket';

type Live = {
    state: LiveState;
    /** Milliseconds the server's clock is ahead of this one. */
    offset: number;
};

/** What the connection knows. Only this file writes it. */
export const useLive = create<Live>()(() => ({
    state: 'connecting',
    offset: 0,
}));

type Listener = (frame: Frame) => void;

const signs = ['pointerdown', 'pointermove', 'keydown', 'wheel'];
const listeners = new Set<Listener>();
/** How many parts of the page listen to each topic. */
const topics = new Map<string, number>();
let holders = 0;
let socket: LiveSocket | null = null;
let touched = true;
let offsets: number[] = [];

const touch = () => (touched = true);

function open() {
    touched = true;
    offsets = [];
    signs.forEach((sign) =>
        window.addEventListener(sign, touch, { passive: true }),
    );
    socket = new LiveSocket({
        url: `${location.origin.replace(/^http/, 'ws')}/api/v1/socket`,
        wasTouched: () => {
            const was = touched;
            touched = false;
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
            for (const listener of [...listeners]) listener(frame);
        },
    });
    for (const topic of topics.keys()) socket.join(topic);
    socket.start();
}

function close() {
    signs.forEach((sign) => window.removeEventListener(sign, touch));
    socket?.stop();
    socket = null;
}

/** Once, however often it is called. */
function once(undo: () => void) {
    let done = false;
    return () => {
        if (done) return;
        done = true;
        undo();
    };
}

/**
 * The one connection of this tab. Whoever needs it holds it, and it closes when nobody does. Each
 * function that takes something returns what gives it back.
 */
export const live = {
    hold() {
        if (++holders === 1) open();
        return once(() => {
            if (--holders === 0) close();
        });
    },
    join(topic: string) {
        const count = topics.get(topic) ?? 0;
        topics.set(topic, count + 1);
        if (!count) socket?.join(topic);
        return once(() => {
            const left = topics.get(topic)! - 1;
            if (left) return void topics.set(topic, left);
            topics.delete(topic);
            socket?.leave(topic);
        });
    },
    listen(listener: Listener) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
    },
    /** Lost while there is no connection. */
    send: (frame: Record<string, unknown>) => socket?.send(frame),
    /** Takes the connection back from the page that got it. */
    reconnect: () => socket?.start(),
};

/**
 * Keeps the connection open while the component is there, hears every frame of it, and listens to
 * one topic if there is one.
 */
export function useLiveConnection(topic: string | null, onFrame: Listener) {
    const handle = useRef(onFrame);
    useEffect(() => {
        handle.current = onFrame;
    });
    useEffect(() => {
        const deafen = live.listen((frame) => handle.current(frame));
        const release = live.hold();
        return () => {
            deafen();
            release();
        };
    }, []);
    useEffect(() => (topic ? live.join(topic) : undefined), [topic]);
}
