// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useRoom, type RoomControls } from '@/features/speaking/hooks/use-room';
import { getTicket } from '@/features/speaking/api/speaking';
import { ApiError } from '@/lib/api/errors';
import { connect } from '@/features/speaking/room/connection';
import { MicError, openMicrophone } from '@/features/speaking/room/microphone';
import type { Phase, ServerMessage } from '@/features/speaking/room/protocol';
import { speak } from '@/features/speaking/room/voice';
import { setup } from '../../render';

vi.mock('@/features/speaking/api/speaking');
vi.mock('@/features/speaking/room/connection');
vi.mock('@/features/speaking/room/voice');
vi.mock('@/features/speaking/room/microphone', async (original) => ({
    ...(await original<object>()),
    openMicrophone: vi.fn(),
}));

const screen = setup();
const open = vi.mocked(openMicrophone);
const sent = vi.fn(() => true);
const closed = vi.fn(async () => {});
let room: RoomControls;
let says: (message: ServerMessage) => void;
let unplug: () => void;
let hears: (pcm: Int16Array) => void;
const sound = vi.fn();
const turnedAway = vi.fn();

function Probe() {
    const controls = useRoom('s-1', turnedAway);
    useEffect(() => {
        room = controls;
    });
    return null;
}
const mic = () => ({
    level: () => 0.5,
    deviceId: 'm',
    listen: (onSound: typeof hears, lost: () => void) => {
        hears = onSound;
        unplug = lost;
    },
    close: vi.fn(),
});
const types = () =>
    sent.mock.calls.map(
        (call) => (call as unknown as [{ type: string }])[0].type,
    );
const sync = (phase: Phase): ServerMessage => ({
    seq: 1,
    type: 'sync',
    mode: 'PRACTICE',
    phase,
    phaseLeft: 40,
    turn: 2,
    left: 800,
    seconds: 900,
    held: false,
    parts: [],
    part: null,
});

beforeEach(async () => {
    vi.clearAllMocks();
    vi.stubGlobal(
        'AudioContext',
        class {
            resume = async () => {};
            close = closed;
        },
    );
    vi.mocked(connect).mockImplementation(({ onMessage }) => {
        says = onMessage;
        return { send: sent, sendSound: sound, close: vi.fn() } as never;
    });
    await screen.render(<Probe />);
});

it('does not begin without a microphone, and can be tried again', async () => {
    open.mockRejectedValueOnce(new MicError('denied'));
    await act(() => room.start());
    expect(room.micProblem).toBe('denied');
    expect(room.started).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(types()).not.toContain('ready');

    open.mockResolvedValueOnce(mic() as never);
    await act(() => room.start());
    expect(room.micProblem).toBeNull();
    expect(room.started).toBe(true);
    expect(types()).toEqual(['ready']);
});

it('waits for the permission even when the room is ready first', async () => {
    let allow!: (value: never) => void;
    open.mockReturnValueOnce(new Promise((resolve) => (allow = resolve)));
    let starting!: Promise<void>;
    await act(async () => {
        starting = room.start();
    });
    await act(async () => says(sync('WAITING')));
    expect(types()).not.toContain('ready');
    expect(speak).not.toHaveBeenCalled();
    await act(async () => {
        allow(mic() as never);
        await starting;
    });
    expect(types()).toEqual(['ready']);
    // The connection was lost and the room starts from what it knows.
    await act(async () => says(sync('WAITING')));
    expect(types()).toEqual(['ready', 'ready']);
});

it('says that the microphone was unplugged and goes on with another one', async () => {
    open.mockResolvedValueOnce(mic() as never);
    await act(() => room.start());
    await act(async () => says(sync('LISTENING')));
    hears(new Int16Array(4));
    expect(sound).toHaveBeenCalledTimes(1);
    await act(async () => unplug());
    expect(room.micProblem).toBe('lost');
    expect(room.started).toBe(true);
    open.mockResolvedValueOnce(mic() as never);
    await act(() => room.retryMic());
    expect(room.micProblem).toBeNull();
    hears(new Int16Array(4));
    expect(sound).toHaveBeenCalledTimes(2);
});

it('sends sound only while the learner is asked', async () => {
    open.mockResolvedValueOnce(mic() as never);
    await act(() => room.start());
    for (const phase of ['WAITING', 'THINKING', 'PREPARING'] as const) {
        await act(async () => says(sync(phase)));
        hears(new Int16Array(4));
    }
    expect(sound).not.toHaveBeenCalled();
});

it('sends nothing while the microphone is off, and stops the clock', async () => {
    open.mockResolvedValueOnce(mic() as never);
    await act(() => room.start());
    await act(async () => says(sync('LISTENING')));
    expect(room.level()).toBe(0.5);
    await act(async () => room.mute(true));
    hears(new Int16Array(4));
    expect(sound).not.toHaveBeenCalled();
    expect(room.level()).toBe(0);
    expect(sent).toHaveBeenLastCalledWith({ type: 'hold', on: true });
    await act(async () => room.mute(false));
    hears(new Int16Array(4));
    expect(sound).toHaveBeenCalledTimes(1);
    expect(sent).toHaveBeenLastCalledWith({ type: 'hold', on: false });
});

it('asks to repeat, to explain and to go on, and stops a line that was read', async () => {
    const stop = vi.fn();
    vi.mocked(speak).mockReturnValue({ stop } as never);
    open.mockResolvedValueOnce(mic() as never);
    await act(() => room.start());
    await act(async () => says(sync('LISTENING')));
    room.repeat();
    room.explain();
    expect(sent).toHaveBeenCalledWith({ type: 'repeat', turn: 2 });
    expect(sent).toHaveBeenCalledWith({ type: 'explain', turn: 2 });
    room.skip();
    expect(types()).not.toContain('played');
    const line = {
        seq: 2,
        type: 'say' as const,
        turn: 2,
        take: 2,
        text: 'Again.',
        seconds: 1,
        audio: 'x',
        visemes: [],
        words: [],
    };
    await act(async () => says(line));
    expect(speak).toHaveBeenCalledTimes(1);
    room.skip();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(sent).toHaveBeenLastCalledWith({ type: 'played', turn: 2 });
    // The same words once more are spoken once more.
    await act(async () => says({ ...line, take: 3 }));
    expect(speak).toHaveBeenCalledTimes(2);
});

it('hands a full room back to the queue instead of showing an end', async () => {
    await act(async () =>
        says({ type: 'end', reason: 'BUSY' } as ServerMessage),
    );
    expect(turnedAway).toHaveBeenCalledExactlyOnceWith(true);
    expect(room.state?.phase).not.toBe('ENDED');
});

it('hands a ticket that comes too early back to the queue', async () => {
    vi.mocked(getTicket).mockRejectedValue(new ApiError(409, 'NOT_YOUR_TURN'));
    const { ticket } = vi.mocked(connect).mock.lastCall![0];
    await expect(ticket()).rejects.toThrow();
    expect(turnedAway).toHaveBeenCalledExactlyOnceWith(false);
});
