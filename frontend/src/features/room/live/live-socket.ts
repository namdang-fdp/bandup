/** Frames Spring sends. `data` depends on the type. */
export type Frame = {
    type: string;
    topic?: string;
    part?: string;
    reason?: string;
    now?: string;
    data?: unknown;
};

export type LiveState =
    | 'connecting'
    | 'open'
    /** Lost, and trying again. */
    | 'waiting'
    /** Too many pages of this learner are open; this one gave way. */
    | 'replaced'
    | 'ended';

const signedOut = 4401;
const replaced = 4409;
const firstWait = 1_000;
const longestWait = 30_000;
/** Spring says something every 25 seconds, so after this the line is dead. */
const silence = 60_000;

type Options = {
    url: string;
    onFrame: (frame: Frame) => void;
    onState: (state: LiveState) => void;
    /** Whether somebody touched the page since the last answer. */
    wasTouched: () => boolean;
};

/**
 * One connection that comes back by itself. Topics are joined again after every break, and Spring
 * answers each with "joined": then whatever happened meanwhile has to be loaded.
 */
export class LiveSocket {
    private socket: WebSocket | null = null;
    private readonly topics = new Set<string>();
    private tries = 0;
    private retry?: ReturnType<typeof setTimeout>;
    private watchdog?: ReturnType<typeof setTimeout>;
    private stopped = true;

    constructor(private readonly options: Options) {}

    start() {
        if (!this.stopped) return;
        this.stopped = false;
        this.tries = 0;
        window.addEventListener('online', this.hurry);
        document.addEventListener('visibilitychange', this.hurry);
        this.connect();
    }

    stop() {
        if (this.stopped) return;
        this.stopped = true;
        window.removeEventListener('online', this.hurry);
        document.removeEventListener('visibilitychange', this.hurry);
        clearTimeout(this.retry);
        clearTimeout(this.watchdog);
        const { socket } = this;
        this.socket = null;
        socket?.close(1000);
    }

    join(topic: string) {
        if (this.topics.has(topic)) return;
        this.topics.add(topic);
        this.send({ type: 'join', topic });
    }

    leave(topic: string) {
        if (this.topics.delete(topic)) this.send({ type: 'leave', topic });
    }

    /** Lost while there is no connection: none of these frames matters later. */
    send(frame: Record<string, unknown>) {
        if (this.socket?.readyState === WebSocket.OPEN)
            this.socket.send(JSON.stringify(frame));
    }

    private connect() {
        clearTimeout(this.retry);
        this.options.onState(this.tries ? 'waiting' : 'connecting');
        const socket = new WebSocket(this.options.url);
        this.socket = socket;
        this.watch();
        socket.onopen = () => {
            if (socket !== this.socket) return;
            this.options.onState('open');
            for (const topic of this.topics) this.send({ type: 'join', topic });
        };
        socket.onmessage = ({ data }) => {
            if (socket !== this.socket) return;
            this.watch();
            const frame = JSON.parse(data as string) as Frame;
            if (frame.type === 'beat') {
                // Only a connection that lasts proves that the server is well again.
                this.tries = 0;
                this.send({ type: 'beat', active: this.options.wasTouched() });
            }
            // Leaving and the answer to joining may cross.
            if (!frame.topic || this.topics.has(frame.topic))
                this.options.onFrame(frame);
        };
        socket.onclose = ({ code }) => {
            if (socket === this.socket) this.lost(code);
        };
    }

    private lost(code?: number) {
        clearTimeout(this.watchdog);
        this.socket = null;
        if (this.stopped) return;
        if (code === signedOut || code === replaced) {
            this.stop();
            this.options.onState(code === signedOut ? 'ended' : 'replaced');
            return;
        }
        this.options.onState('waiting');
        // Everybody loses the connection at once when Spring restarts, so nobody waits the same.
        const wait = Math.min(longestWait, firstWait * 2 ** this.tries++);
        this.retry = setTimeout(
            () => this.connect(),
            wait * (0.5 + Math.random() / 2),
        );
    }

    /** No reason to sit out the wait once the network or the learner is back. */
    private readonly hurry = () => {
        if (this.socket || document.visibilityState === 'hidden') return;
        this.tries = 1;
        this.connect();
    };

    private watch() {
        clearTimeout(this.watchdog);
        this.watchdog = setTimeout(() => {
            const { socket } = this;
            this.lost();
            socket?.close();
        }, silence);
    }
}
