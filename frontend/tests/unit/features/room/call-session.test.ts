// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/room/api/call';
import type { Call } from '@/features/room/api/call';
import type {
    CallConnection,
    ConnectionEvents,
} from '@/features/room/call/connection';
import { CallSession } from '@/features/room/call/session';
import { outside, useCall } from '@/features/room/stores/call';
import { ApiError } from '@/lib/api/errors';

vi.mock('@/features/room/api/call');
vi.mock('@/features/room/call/voice-meter', () => ({
    VoiceMeter: class {
        level = () => 0.5;
        close = () => {};
    },
}));

/** Stands in for any provider: the session may not know which one it is. */
class FakeConnection implements CallConnection {
    static all: FakeConnection[] = [];
    closed = false;
    constructor(readonly events: ConnectionEvents) {
        FakeConnection.all.push(this);
    }
    send = vi.fn((source: string) =>
        Promise.resolve(`${source}-${FakeConnection.all.length}`),
    );
    swap = vi.fn(() => Promise.resolve());
    mute = vi.fn(() => Promise.resolve());
    stop = vi.fn(() => Promise.resolve());
    want = vi.fn();
    calm = vi.fn();
    levels = vi.fn(() => ({}));
    health = vi.fn(() => Promise.resolve({ loss: 0, kbps: 1000 }));
    close = () => (this.closed = true);
}

const track = () =>
    ({ enabled: true, kind: 'audio', stop: vi.fn(), onended: null }) as never;
const call = (seatId: string, mine: string[] = []): Call => ({
    mode: 'FULL',
    quality: 'HIGH',
    minutesLeft: 100,
    maxPeople: 12,
    maxCameras: 6,
    seatId,
    people: [
        {
            userId: 'me',
            me: true,
            hidden: false,
            tracks: mine.map((id) => ({ id, source: 'MIC', muted: false })),
        },
        {
            userId: 'binh',
            me: false,
            hidden: false,
            tracks: [{ id: 'his-mic', source: 'MIC', muted: false }],
        },
    ],
});
const last = () => FakeConnection.all.at(-1)!;
const state = () => useCall.getState();
let session: CallSession;
let seats = 0;

beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(api.enterCall).mockImplementation(() =>
        Promise.resolve({
            id: `seat-${++seats}`,
            silenceSeconds: 45,
            iceServers: [],
        }),
    );
    vi.mocked(api.leaveCall).mockResolvedValue({} as never);
    vi.mocked(api.keepSeat).mockResolvedValue({} as never);
    seats = 0;
    FakeConnection.all = [];
    useCall.setState(outside, true);
    session = new CallSession(
        useCall,
        (_, __, events) => new FakeConnection(events),
        () => Promise.resolve(track()),
    );
});
afterEach(() => {
    session.leave();
    vi.clearAllMocks();
    vi.useRealTimers();
});

it('sends what was turned on before entering', async () => {
    await session.turnOn('MIC');
    expect(FakeConnection.all).toHaveLength(0);
    await session.enter('room');
    await vi.advanceTimersByTimeAsync(0);
    expect(state()).toMatchObject({ status: 'in', seatId: 'seat-1' });
    expect(state().own.MIC).toMatchObject({ trackId: 'MIC-1', muted: false });
});

it('asks for voices as soon as it knows them', async () => {
    session.update(call('seat-1'));
    await session.enter('room');
    expect(last().want).toHaveBeenLastCalledWith([
        { trackId: 'his-mic', quality: 'HIGH' },
    ]);
});

it('comes back with the same microphone after the line broke', async () => {
    await session.turnOn('MIC');
    await session.enter('room');
    await vi.advanceTimersByTimeAsync(0);
    const { media } = state().own.MIC!;
    last().events.onLost();
    expect(state().status).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(2_000);
    expect(state()).toMatchObject({ status: 'in', seatId: 'seat-2' });
    expect(state().own.MIC).toEqual({ media, trackId: 'MIC-2', muted: false });
    expect(FakeConnection.all[0].closed).toBe(true);
});

it('says that the line stands still until it moves again', async () => {
    await session.enter('room');
    last().events.onStalled();
    expect(state()).toMatchObject({ status: 'in', stalled: true });
    last().events.onConnected();
    expect(state().stalled).toBe(false);
    last().events.onStalled();
    last().events.onLost();
    expect(state()).toMatchObject({ status: 'reconnecting', stalled: false });
});

it('gives up after many tries instead of trying for ever', async () => {
    await session.enter('room');
    vi.mocked(api.enterCall).mockRejectedValue(
        new ApiError(503, 'CALL_UNAVAILABLE'),
    );
    last().events.onLost();
    await vi.advanceTimersByTimeAsync(200_000);
    expect(state()).toMatchObject({ status: 'out', ended: 'FAILED' });
});

it.each([
    ['CALL_FULL', 409, 'FULL'],
    ['CALL_LOCKED', 403, 'LOCKED'],
    ['CALL_PAUSED', 503, 'PAUSED'],
    ['NOT_FOUND', 404, 'REMOVED'],
])('does not try again after %s', async (code, status, ended) => {
    vi.mocked(api.enterCall).mockRejectedValue(new ApiError(status, code));
    await session.enter('room');
    expect(state()).toMatchObject({ status: 'out', ended });
});

it('gives way when the learner calls from somewhere else', async () => {
    await session.turnOn('MIC');
    await session.enter('room');
    const { media } = state().own.MIC!;
    session.ended('another-seat', 'MOVED');
    expect(state().status).toBe('in');
    session.ended('seat-1', 'MOVED');
    expect(state()).toMatchObject({ status: 'out', ended: 'MOVED', own: {} });
    expect(media!.stop).toHaveBeenCalled();
    expect(api.leaveCall).not.toHaveBeenCalled();
});

it('turns the microphone off when the host did', async () => {
    await session.turnOn('MIC');
    await session.enter('room');
    await vi.advanceTimersByTimeAsync(0);
    session.update(call('seat-1', ['MIC-1']));
    expect(state().own.MIC).toBeDefined();
    session.update(call('seat-1', []));
    expect(state().own.MIC).toBeUndefined();
});

it('believes no list that is older than the seat', async () => {
    await session.turnOn('MIC');
    await session.enter('room');
    await vi.advanceTimersByTimeAsync(0);
    session.update(call('an-older-seat', []));
    expect(state().own.MIC).toBeDefined();
});

it('keeps its seat, and takes another when Spring gave it away', async () => {
    await session.enter('room');
    await vi.advanceTimersByTimeAsync(15_000);
    expect(api.keepSeat).toHaveBeenCalledTimes(1);
    vi.mocked(api.keepSeat).mockRejectedValue(
        new ApiError(409, 'CALL_SEAT_LOST'),
    );
    await vi.advanceTimersByTimeAsync(17_000);
    expect(state().seatId).toBe('seat-2');
});

it('drops a device that was turned off while the browser still asked', async () => {
    let give: (media: never) => void = () => {};
    session = new CallSession(
        useCall,
        (_, __, events) => new FakeConnection(events),
        () => new Promise((resolve) => (give = resolve)),
    );
    const turning = session.turnOn('CAMERA');
    await session.turnOff('CAMERA');
    const media = track() as MediaStreamTrack;
    give(media as never);
    await turning;
    expect(media.stop).toHaveBeenCalled();
    expect(state().own.CAMERA).toBeUndefined();
});

it('leaves at once and frees the seat', async () => {
    await session.turnOn('MIC');
    await session.enter('room');
    const { media } = state().own.MIC!;
    session.leave();
    expect(state()).toMatchObject({ status: 'out', ended: null, own: {} });
    expect(media!.stop).toHaveBeenCalled();
    expect(api.leaveCall).toHaveBeenCalledWith({
        roomId: 'room',
        seatId: 'seat-1',
    });
});
