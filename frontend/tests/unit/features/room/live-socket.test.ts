// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LiveSocket } from '@/features/room/live/live-socket';

class FakeSocket {
    static all: FakeSocket[] = [];
    static OPEN = 1;
    readyState = 0;
    sent: Record<string, unknown>[] = [];
    onopen?: () => void;
    onmessage?: (event: { data: string }) => void;
    onclose?: (event: { code: number }) => void;
    constructor(readonly url: string) {
        FakeSocket.all.push(this);
    }
    send(text: string) {
        this.sent.push(JSON.parse(text));
    }
    close(code = 1005) {
        this.readyState = 3;
        this.onclose?.({ code });
    }
    open() {
        this.readyState = 1;
        this.onopen?.();
    }
    receive(frame: object) {
        this.onmessage?.({ data: JSON.stringify(frame) });
    }
}

const last = () => FakeSocket.all.at(-1)!;
const onFrame = vi.fn();
const onState = vi.fn();
let live: LiveSocket;

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.stubGlobal('WebSocket', FakeSocket);
    FakeSocket.all = [];
    onFrame.mockClear();
    onState.mockClear();
    live = new LiveSocket({
        url: 'ws://test/api/v1/socket',
        onFrame,
        onState,
        wasTouched: () => true,
    });
    live.start();
});
afterEach(() => {
    live.stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('joins a room chosen before the line was up', () => {
    live.join('room:1');
    expect(last().sent).toEqual([]);
    last().open();
    expect(last().sent).toEqual([{ type: 'join', topic: 'room:1' }]);
    expect(onState).toHaveBeenLastCalledWith('open');
});

it('answers every beat and says whether somebody is there', () => {
    last().open();
    last().receive({ type: 'beat', now: '2026-12-26T00:00:00Z' });
    expect(last().sent).toEqual([{ type: 'beat', active: true }]);
    expect(onFrame).toHaveBeenCalledOnce();
});

it('comes back by itself, slower each time, and joins again', () => {
    live.join('room:1');
    last().open();
    last().close(1006);
    expect(onState).toHaveBeenLastCalledWith('waiting');
    vi.advanceTimersByTime(999);
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(2);
    last().close(1006);
    vi.advanceTimersByTime(1_999);
    expect(FakeSocket.all).toHaveLength(2);
    vi.advanceTimersByTime(1);
    last().open();
    expect(last().sent).toEqual([{ type: 'join', topic: 'room:1' }]);
});

it('never waits longer than half a minute and a half', () => {
    for (let i = 0; i < 12; i++) {
        last().close(1006);
        vi.advanceTimersByTime(30_000);
        expect(FakeSocket.all).toHaveLength(i + 2);
    }
});

it('spreads out the pages that lost the line at the same moment', () => {
    vi.mocked(Math.random).mockReturnValue(0);
    last().close(1006);
    vi.advanceTimersByTime(500);
    expect(FakeSocket.all).toHaveLength(2);
});

it('gives up a line that went silent', () => {
    last().open();
    vi.advanceTimersByTime(60_000);
    expect(onState).toHaveBeenLastCalledWith('waiting');
    vi.advanceTimersByTime(1_000);
    expect(FakeSocket.all).toHaveLength(2);
});

it('tries at once when the network is back', () => {
    for (let i = 0; i < 5; i++) {
        last().close(1006);
        vi.advanceTimersByTime(30_000);
    }
    last().close(1006);
    const before = FakeSocket.all.length;
    window.dispatchEvent(new Event('online'));
    expect(FakeSocket.all).toHaveLength(before + 1);
});

it.each([
    [4401, 'ended'],
    [4409, 'replaced'],
])('stays closed after %i', (code, state) => {
    last().open();
    last().close(code);
    vi.advanceTimersByTime(120_000);
    window.dispatchEvent(new Event('online'));
    expect(FakeSocket.all).toHaveLength(1);
    expect(onState).toHaveBeenLastCalledWith(state);
    // A click on "use it here" still works.
    live.start();
    expect(FakeSocket.all).toHaveLength(2);
});

it('drops what arrives late for a room it left', () => {
    live.join('room:1');
    last().open();
    live.leave('room:1');
    last().receive({ type: 'changed', topic: 'room:1', part: 'TIMER' });
    expect(onFrame).not.toHaveBeenCalled();
});
