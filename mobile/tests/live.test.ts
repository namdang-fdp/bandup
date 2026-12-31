import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { connectLive } from '~/lib/live';

vi.mock('react-native', () => ({
    AppState: {
        currentState: 'active',
        addEventListener: () => ({ remove() {} }),
    },
}));
vi.mock('~/lib/api/client', () => ({ jar: { header: () => 'session=1' } }));

class FakeSocket {
    static all: FakeSocket[] = [];
    sent: string[] = [];
    closed = false;
    onopen?: () => void;
    onmessage?: (event: { data: string }) => void;
    onclose?: (event: { code: number }) => void;
    constructor(
        readonly url: string,
        _protocols: undefined,
        readonly options: { headers: Record<string, string> },
    ) {
        FakeSocket.all.push(this);
    }
    send = (text: string) => void this.sent.push(text);
    close = () => void (this.closed = true);
}
const last = () => FakeSocket.all.at(-1)!;

beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.all = [];
    vi.stubGlobal('WebSocket', FakeSocket);
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

test('joins its topic with the session and answers the beat', () => {
    const frames: string[] = [];
    const stop = connectLive('speaking-queue:1', ({ type }) =>
        frames.push(type),
    );
    expect(last().url).toBe('wss://bandup.dorriss.com/api/v1/socket');
    expect(last().options.headers).toEqual({
        origin: 'https://bandup.dorriss.com',
        Cookie: 'session=1',
    });
    last().onopen?.();
    last().onmessage?.({ data: '{"type":"beat"}' });
    expect(last().sent).toEqual([
        '{"type":"join","topic":"speaking-queue:1"}',
        '{"type":"beat","active":true}',
    ]);
    expect(frames).toEqual(['beat']);
    stop();
    expect(last().closed).toBe(true);
});

test('comes back after a break, also when nobody said that the line is dead', async () => {
    const stop = connectLive('speaking-queue:1', () => {});
    last().onclose?.({ code: 1006 });
    await vi.advanceTimersByTimeAsync(1_500);
    expect(FakeSocket.all).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(63_000);
    expect(FakeSocket.all[1].closed).toBe(true);
    expect(FakeSocket.all).toHaveLength(3);
    stop();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(FakeSocket.all).toHaveLength(3);
});

test.each([4401, 4409])('stays away after %i', async (code) => {
    connectLive('speaking-queue:1', () => {});
    last().onclose?.({ code });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(FakeSocket.all).toHaveLength(1);
});
