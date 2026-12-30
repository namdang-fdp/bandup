// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
    useRecorder,
    type Recording,
} from '@/features/practice/hooks/use-recorder';
import { setup } from '../../render';

const screen = setup();
const seen = vi.fn<(recorder: ReturnType<typeof useRecorder>) => void>();
function Page(options: Parameters<typeof useRecorder>[0]) {
    seen(useRecorder(options));
    return null;
}
const now = () => seen.mock.lastCall![0];

const track = { stop: vi.fn(), onended: null as (() => void) | null };
const getUserMedia = vi.fn();
const close = vi.fn();
let port: { onmessage?: (event: { data: Float32Array }) => void };
const done = vi.fn<(recording: Recording) => void>();

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    port = {};
    getUserMedia.mockResolvedValue({ getTracks: () => [track] });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    vi.stubGlobal(
        'AudioContext',
        class {
            state = 'running';
            sampleRate = 16_000;
            audioWorklet = { addModule: async () => {} };
            resume = async () => {};
            close = async () => void close((this.state = 'closed'));
            createMediaStreamSource = () => ({ connect() {} });
        },
    );
    vi.stubGlobal(
        'AudioWorkletNode',
        class {
            port = port;
            connect() {}
        },
    );
    URL.createObjectURL = () => 'blob:1';
});
afterEach(() => {
    vi.useRealTimers();
});

const start = () => act(async () => void now().start(done));
const hear = (level: number, seconds: number) =>
    act(async () => {
        for (let i = 0; i < seconds * 20; i++)
            port.onmessage!({ data: new Float32Array(800).fill(level) });
    });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it('stops by itself after the voice, and turns the microphone off', async () => {
    await screen.render(<Page />);
    await start();
    expect(now().phase).toBe('recording');
    await hear(0, 1);
    await hear(0.3, 1);
    await hear(0, 1.4);
    expect(done).not.toHaveBeenCalled();
    expect(now().levels.length).toBe(68);
    await hear(0, 0.1);
    expect(now().phase).toBe('idle');
    expect(track.stop).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
    const [recording] = done.mock.calls[0];
    expect(recording).toMatchObject({ voice: true, url: 'blob:1' });
    expect(recording.wav.size).toBe(44 + 2 * 32_000);
});

it('waits a moment for the last sound when the button is pressed', async () => {
    await screen.render(<Page />);
    await start();
    await hear(0.3, 1);
    act(() => now().stop());
    await hear(0.3, 0.1);
    expect(done).not.toHaveBeenCalled();
    await wait(200);
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0].wav.size).toBeGreaterThan(44 + 32_000);
});

it('stops after 20 seconds, even when no sound arrives any more', async () => {
    await screen.render(<Page />);
    await start();
    await hear(0.3, 1);
    await wait(20_000);
    expect(done).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalled();
});

it('says when only silence was recorded', async () => {
    await screen.render(<Page />);
    await start();
    await hear(0, 8);
    expect(done.mock.calls[0][0].voice).toBe(false);
});

it('turns the microphone off without a recording when the learner leaves', async () => {
    await screen.render(<Page />);
    await start();
    await hear(0.3, 1);
    await act(async () => now().cancel());
    expect(track.stop).toHaveBeenCalled();
    expect(now().phase).toBe('idle');

    await start();
    track.stop.mockClear();
    await screen.render(null);
    expect(track.stop).toHaveBeenCalled();
    await wait(30_000);
    expect(done).not.toHaveBeenCalled();
});

it('turns the microphone off when permission comes after the learner left', async () => {
    let allow: (stream: unknown) => void = () => {};
    getUserMedia.mockReturnValue(new Promise((yes) => (allow = yes)));
    await screen.render(<Page />);
    await start();
    expect(now().phase).toBe('asking');
    await act(async () => now().cancel());
    await act(async () => allow({ getTracks: () => [track] }));
    expect(track.stop).toHaveBeenCalled();
    expect(now().phase).toBe('idle');
});

it('keeps what was said when the microphone is unplugged', async () => {
    await screen.render(<Page />);
    await start();
    await hear(0.3, 1);
    await act(async () => track.onended!());
    expect(done).toHaveBeenCalledTimes(1);
});

it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'missing'],
    ['NotReadableError', 'failed'],
])('explains %s', async (name, problem) => {
    getUserMedia.mockRejectedValue(new DOMException('', name));
    await screen.render(<Page />);
    await start();
    expect(now()).toMatchObject({ phase: 'idle', problem });
    expect(close).toHaveBeenCalled();
});

it('explains a browser that cannot record', async () => {
    vi.stubGlobal('navigator', {});
    await screen.render(<Page />);
    await start();
    expect(now()).toMatchObject({ phase: 'idle', problem: 'failed' });
});

it('lets somebody think in the middle of an answer, up to its own limit', async () => {
    await screen.render(<Page seconds={40} answer />);
    await start();
    await hear(0.3, 1);
    await hear(0, 10);
    await hear(0.3, 20);
    expect(done).not.toHaveBeenCalled();
    await wait(40_000);
    expect(done).toHaveBeenCalledTimes(1);
    // More than the 20 seconds of one sentence.
    expect(done.mock.calls[0][0].wav.size).toBeGreaterThan(44 + 30 * 32_000);
});

it('hands over no answer that was cut off by an unplugged microphone', async () => {
    await screen.render(<Page answer />);
    await start();
    await hear(0.3, 1);
    await act(async () => track.onended!());
    await wait(30_000);
    expect(done).not.toHaveBeenCalled();
    expect(now()).toMatchObject({ phase: 'idle', problem: 'lost' });
    expect(track.stop).toHaveBeenCalled();
});

it('prefers the microphone that was chosen', async () => {
    await screen.render(<Page device="m-1" />);
    await start();
    expect(getUserMedia).toHaveBeenCalledWith({
        audio: { channelCount: 1, deviceId: { ideal: 'm-1' } },
    });
});
