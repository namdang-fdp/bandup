// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connect, type Trouble } from '@/features/speaking/room/connection';
import type { ServerMessage } from '@/features/speaking/room/protocol';
import { ApiError } from '@/lib/api/errors';

class Socket {
    static readonly all: Socket[] = [];
    readyState = 0;
    bufferedAmount = 0;
    sent: unknown[] = [];
    onopen?: () => void;
    onmessage?: (event: { data: string }) => void;
    onclose?: (event: { code: number }) => void;
    constructor(
        readonly url: string,
        readonly protocol: string,
    ) {
        Socket.all.push(this);
    }
    send(data: unknown) {
        this.sent.push(typeof data === 'string' ? JSON.parse(data) : data);
    }
    close() {
        this.readyState = 3;
    }
    opens() {
        this.readyState = WebSocket.OPEN;
        this.onopen?.();
    }
    says(message: object) {
        this.onmessage?.({ data: JSON.stringify(message) });
    }
    drops(code = 1006) {
        this.readyState = 3;
        this.onclose?.({ code });
    }
}
const last = () => Socket.all.at(-1)!;
const sync = { seq: 1, type: 'sync', phase: 'WAITING' };

let messages: ServerMessage[];
let troubles: (Trouble | null)[];
let tickets: number;
let refusal: Error | null;
let path: string | undefined;

function room() {
    return connect({
        ticket: async () => {
            tickets++;
            if (refusal) throw refusal;
            return { ticket: `ticket-${tickets}`, path };
        },
        onMessage: (message) => messages.push(message),
        onTrouble: (trouble) => troubles.push(trouble),
        open: (url, protocol) =>
            new Socket(url, protocol) as unknown as WebSocket,
    });
}
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
    vi.useFakeTimers();
    Socket.all.length = 0;
    [messages, troubles, tickets, refusal] = [[], [], 0, null];
    path = undefined;
});
afterEach(() => vi.useRealTimers());

describe('the connection to the room', () => {
    it('shows its ticket in the first frame and never in the address', async () => {
        const connection = room();
        await pass(0);
        last().opens();
        expect(last().url).toBe('ws://localhost:3000/ws/speaking');
        expect(last().protocol).toBe('bandup.speaking.v1');
        expect(last().sent).toEqual([{ type: 'join', ticket: 'ticket-1' }]);
        last().says(sync);
        expect(messages).toEqual([sync]);
        await pass(20_000);
        expect(last().sent.at(-1)).toEqual({ type: 'ping' });
        connection.close();
        await pass(60_000);
        expect(last().sent).toHaveLength(2);
    });

    it('comes back with a new ticket after the network was gone', async () => {
        const connection = room();
        await pass(0);
        last().opens();
        last().says(sync);
        last().drops();
        expect(troubles).toEqual([null, 'lost']);
        await pass(500);
        expect(Socket.all).toHaveLength(2);
        last().opens();
        expect(last().sent[0]).toEqual({ type: 'join', ticket: 'ticket-2' });
        last().says(sync);
        expect(troubles.at(-1)).toBeNull();
        connection.close();
    });

    it('goes where the ticket says, again on every try', async () => {
        path = '/ws/speaking/a';
        const connection = room();
        await pass(0);
        expect(last().url).toBe('ws://localhost:3000/ws/speaking/a');
        path = '/ws/speaking/b';
        last().drops();
        await pass(500);
        expect(last().url).toBe('ws://localhost:3000/ws/speaking/b');
        connection.close();
    });

    it('comes back at once when the browser is online again', async () => {
        const connection = room();
        await pass(0);
        last().opens();
        last().says(sync);
        refusal = new ApiError(null, 'NETWORK_ERROR');
        last().drops();
        await pass(8_000);
        const before = tickets;
        refusal = null;
        window.dispatchEvent(new Event('online'));
        await pass(0);
        expect(tickets).toBe(before + 1);
        connection.close();
    });

    it('gives up when the room has closed without it', async () => {
        room();
        await pass(0);
        last().opens();
        last().says(sync);
        refusal = new ApiError(null, 'NETWORK_ERROR');
        last().drops();
        await pass(70_000);
        expect(troubles.at(-1)).toBe('gone');
        const tried = tickets;
        await pass(60_000);
        expect(tickets).toBe(tried);
    });

    it.each([401, 403, 404, 409])(
        'stops at once after a %i',
        async (status) => {
            refusal = new ApiError(status, 'SESSION_OVER');
            room();
            await pass(10_000);
            expect(tickets).toBe(1);
            expect(troubles).toEqual(['gone']);
        },
    );

    it('leaves the session to the other tab', async () => {
        room();
        await pass(0);
        last().opens();
        last().says(sync);
        last().drops(4001);
        await pass(60_000);
        expect(Socket.all).toHaveLength(1);
        expect(troubles.at(-1)).toBe('replaced');
    });

    it('does not come back after the end', async () => {
        room();
        await pass(0);
        last().opens();
        last().says(sync);
        last().says({ seq: 2, type: 'end', reason: 'COMPLETED' });
        last().drops(1000);
        await pass(60_000);
        expect(Socket.all).toHaveLength(1);
        expect(troubles).toEqual([null]);
    });

    it('drops sound that the network cannot carry in time', async () => {
        const connection = room();
        const piece = new ArrayBuffer(8);
        expect(connection.sendSound(piece)).toBe(false);
        await pass(0);
        last().opens();
        expect(connection.sendSound(piece)).toBe(true);
        last().bufferedAmount = 100_000;
        expect(connection.sendSound(piece)).toBe(false);
        connection.close();
    });
});
