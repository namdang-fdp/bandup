import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Spot } from '@/features/town/live/crowd';
import { createStroll } from '@/features/town/live/stroll';
import { ApiError } from '@/lib/api/errors';
import type { Frame } from '@/lib/live/live-socket';

const line = vi.hoisted(() => ({
    hear: undefined as ((frame: object) => void) | undefined,
    log: [] as string[],
    sent: [] as Record<string, unknown>[],
}));
vi.mock('@/lib/live/live', () => ({
    live: {
        hold: () => () => line.log.push('release'),
        listen: (listener: (frame: object) => void) => {
            line.hear = listener;
            return () => (line.hear = undefined);
        },
        join: (topic: string) => {
            line.log.push(`join ${topic}`);
            return () => line.log.push(`leave ${topic}`);
        },
        send: (frame: Record<string, unknown>) => line.sent.push(frame),
    },
}));
const api = vi.hoisted(() => ({ enterAlley: vi.fn(), leaveAlley: vi.fn() }));
vi.mock('@/features/town/live/api', () => api);

const visit = (visitId: string, id = 'a1') => ({
    id,
    visitId,
    userId: 'me',
    limit: 12,
    calls: true,
    locked: false,
});
const topic = 'alley:a1';
let spot: Spot;
let stop: (() => void) | undefined;
const hear = (frame: Frame) => line.hear?.(frame);
const moves = () => line.sent.filter(({ type }) => type === 'move');

async function start() {
    const control = createStroll(() => spot);
    stop = control.start();
    await vi.advanceTimersByTimeAsync(1);
    return control;
}

beforeEach(() => {
    vi.useFakeTimers();
    line.log = [];
    line.sent = [];
    spot = {
        place: 'alley',
        x: 0,
        z: 0,
        face: 0,
        pace: 0,
        air: 0,
        seat: false,
    };
    api.enterAlley.mockReset().mockResolvedValue(visit('v1'));
    api.leaveAlley.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
    stop?.();
    stop = undefined;
    vi.useRealTimers();
});

it('enters, looks around, and tells where you are only when you moved', async () => {
    const control = await start();
    expect(control.now().state).toBe('entering');
    expect(line.log).toEqual([`join ${topic}`]);
    hear({ type: 'joined', topic });
    expect(control.now().state).toBe('inside');
    expect(line.sent).toEqual([{ type: 'look', topic }]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(moves()).toEqual([
        { ...spot, type: 'move', topic, visitId: 'v1', place: 'ALLEY' },
    ]);
    spot = { ...spot, x: 0.5 };
    await vi.advanceTimersByTimeAsync(1_000);
    expect(moves()).toHaveLength(2);
});

it('never sends more than five moves a second', async () => {
    await start();
    hear({ type: 'joined', topic });
    for (let i = 0; i < 300; i++) {
        spot = { ...spot, x: i / 100 };
        await vi.advanceTimersByTimeAsync(16);
    }
    expect(moves().length).toBeLessThanOrEqual(25);
    expect(moves().length).toBeGreaterThan(20);
});

it('looks and tells again after the connection came back', async () => {
    const control = await start();
    hear({ type: 'joined', topic });
    hear({
        type: 'people',
        topic,
        data: [
            { ...spot, id: 'an', place: 'ALLEY' },
            { ...spot, id: 'me' },
        ],
    });
    expect(control.crowd.ids()).toEqual(['an']);
    await vi.advanceTimersByTimeAsync(300);
    line.sent = [];
    hear({ type: 'joined', topic });
    expect(control.crowd.ids()).toEqual([]);
    await vi.advanceTimersByTimeAsync(300);
    expect(line.sent.map(({ type }) => type)).toEqual(['look', 'move']);
    expect(api.enterAlley).toHaveBeenCalledTimes(1);
});

it.each([
    { type: 'refused', topic },
    { type: 'removed', topic, reason: 'LOST' },
])('enters again when the stay ended: $type', async (frame) => {
    const control = await start();
    hear({ type: 'joined', topic });
    api.enterAlley.mockResolvedValue(visit('v2', 'a2'));
    hear(frame);
    await vi.advanceTimersByTimeAsync(1_100);
    expect(line.log).toEqual([
        `join ${topic}`,
        `leave ${topic}`,
        'join alley:a2',
    ]);
    hear({ type: 'joined', topic: 'alley:a2' });
    expect(control.now().state).toBe('inside');
});

it('gives way to a newer page until asked back', async () => {
    const control = await start();
    hear({ type: 'joined', topic });
    hear({ type: 'alley-visit', data: { visitId: 'v1' } });
    expect(control.now().state).toBe('inside');
    hear({ type: 'alley-visit', data: { visitId: 'v2' } });
    expect(control.now().state).toBe('elsewhere');
    await vi.advanceTimersByTimeAsync(120_000);
    expect(api.enterAlley).toHaveBeenCalledTimes(1);
    api.enterAlley.mockResolvedValue(visit('v3'));
    control.enter();
    // Its own news may come before the answer does.
    hear({ type: 'alley-visit', data: { visitId: 'v3' } });
    await vi.advanceTimersByTimeAsync(1);
    hear({ type: 'joined', topic });
    expect(control.now().state).toBe('inside');
});

it('stays out when an administrator showed you out', async () => {
    const control = await start();
    hear({ type: 'joined', topic });
    hear({ type: 'removed', topic, reason: 'KICKED' });
    expect(control.now().state).toBe('removed');
    await vi.advanceTimersByTimeAsync(120_000);
    expect(api.enterAlley).toHaveBeenCalledTimes(1);
});

it('walks alone when it is closed, and tries again after a failure', async () => {
    api.enterAlley.mockRejectedValueOnce(new ApiError(503, 'X'));
    api.enterAlley.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN'));
    const control = await start();
    expect(control.now().state).toBe('entering');
    await vi.advanceTimersByTimeAsync(2_100);
    expect(control.now().state).toBe('alone');
    await vi.advanceTimersByTimeAsync(300_000);
    expect(api.enterAlley).toHaveBeenCalledTimes(2);
});

it('leaves with the page, even when the answer comes too late', async () => {
    await start();
    stop?.();
    expect(api.leaveAlley).toHaveBeenCalledWith(visit('v1'));
    expect(line.log).toEqual([`join ${topic}`, `leave ${topic}`, 'release']);

    let answer: (value: object) => void = () => {};
    api.enterAlley.mockReturnValue(new Promise((done) => (answer = done)));
    await start();
    stop?.();
    api.leaveAlley.mockClear();
    answer(visit('late'));
    await vi.advanceTimersByTimeAsync(1);
    expect(api.leaveAlley).toHaveBeenCalledWith(visit('late'));
});

it('shows a gesture at most once a second, with the page that has you', async () => {
    const control = await start();
    control.show('WAVE');
    hear({ type: 'joined', topic });
    const shown = () => line.sent.filter(({ type }) => type === 'gesture');
    expect(shown()).toEqual([]);
    control.show('WAVE');
    control.show('CLAP');
    expect(shown()).toEqual([
        { type: 'gesture', topic, visitId: 'v1', gesture: 'WAVE' },
    ]);
    await vi.advanceTimersByTimeAsync(1_200);
    control.show('CLAP');
    expect(shown()).toHaveLength(2);

    hear({ type: 'gesture', topic, data: { id: 'an', gesture: 'HEART' } });
    expect(control.sayings.gesture('an')?.kind).toBe('HEART');
    hear({
        type: 'gesture',
        topic: 'alley:x',
        data: { id: 'b', gesture: 'WAVE' },
    });
    expect(control.sayings.gesture('b')).toBeUndefined();
});

it('knows when reports took the chat away, and when it is back', async () => {
    const control = await start();
    hear({ type: 'joined', topic });
    hear({ type: 'alley-locked', data: { locked: true } });
    expect(control.now().visit?.locked).toBe(true);
    hear({ type: 'alley-locked', data: { locked: false } });
    expect(control.now().visit?.locked).toBe(false);
    expect(control.now().state).toBe('inside');
});

it('asks for a place by the well when there is no scene to walk in', async () => {
    const control = createStroll();
    stop = control.start();
    await vi.advanceTimersByTimeAsync(1);
    hear({ type: 'joined', topic });
    expect(line.sent).toEqual([
        { type: 'look', topic },
        { type: 'bench', topic, visitId: 'v1' },
    ]);
    expect(control.seat()).toBeUndefined();
    hear({
        type: 'people',
        topic,
        data: [{ ...spot, id: 'me', place: 'ALLEY', x: -10, seat: true }],
    });
    expect(control.seat()).toMatchObject({ place: 'alley', x: -10 });
    expect(control.crowd.ids()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(moves()).toEqual([]);
});
