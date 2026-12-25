import { afterEach, expect, it, vi } from 'vitest';
import {
    barsOf,
    isOver,
    levelsOf,
    maxSeconds,
    speechRate,
    toSpeechRate,
    toWav,
    trim,
    voiceIn,
} from '@/features/practice/utils/recording';

const steps = (level: number, seconds: number) =>
    Array<number>(Math.round(seconds * 20)).fill(level);
const tone = (seconds: number, loud = 0.5) =>
    new Float32Array(Math.round(seconds * speechRate)).fill(loud);
const join = (...all: Float32Array[]) =>
    new Float32Array(all.flatMap((one) => [...one]));

afterEach(() => vi.unstubAllGlobals());

it('writes the only WAV that the server accepts', async () => {
    const wav = toWav(new Float32Array([0, 1, -1, 2, 0.5]));
    expect(wav.type).toBe('audio/wav');
    const view = new DataView(await wav.arrayBuffer());
    const text = (at: number) =>
        String.fromCharCode(...new Uint8Array(view.buffer, at, 4));
    expect([text(0), text(8), text(12), text(36)]).toEqual([
        'RIFF',
        'WAVE',
        'fmt ',
        'data',
    ]);
    expect(view.getUint32(4, true)).toBe(view.byteLength - 8);
    // Size of the format, PCM, one channel, 16 kHz, bytes a second, bytes a sample, 16 bits.
    expect([
        view.getUint32(16, true),
        view.getUint16(20, true),
        view.getUint16(22, true),
        view.getUint32(24, true),
        view.getUint32(28, true),
        view.getUint16(32, true),
        view.getUint16(34, true),
        view.getUint32(40, true),
    ]).toEqual([16, 1, 1, 16_000, 32_000, 2, 16, 10]);
    // Too loud is cut, not turned over.
    expect([0, 1, 2, 3, 4].map((i) => view.getInt16(44 + i * 2, true))).toEqual(
        [0, 32767, -32767, 32767, 16384],
    );
});

it('never makes a file that is too long', () => {
    const wav = toWav(trim(tone(maxSeconds + 3), speechRate));
    expect(wav.size).toBe(44 + 640_000);
    expect(wav.size).toBeLessThanOrEqual(645_000);
});

it('cuts the silence around the voice but keeps its quiet end', () => {
    const samples = join(tone(2, 0), tone(1), tone(3, 0));
    expect(trim(samples, speechRate).length / speechRate).toBeCloseTo(2);
    // Nobody spoke: nothing to go by, so it is all kept.
    expect(trim(tone(2, 0), speechRate)).toHaveLength(2 * speechRate);
});

it('finds a voice in a quiet and in a noisy room', () => {
    expect(voiceIn(steps(0.005, 1))).toBeNull();
    expect(voiceIn([])).toBeNull();
    expect(voiceIn([...steps(0, 1), ...steps(0.03, 1)])).toEqual({
        from: 20,
        to: 40,
    });
    const fan = steps(0.04, 1);
    expect(voiceIn(fan)).toBeNull();
    expect(voiceIn([...fan, ...steps(0.3, 0.5), ...fan])).toEqual({
        from: 20,
        to: 30,
    });
    // The microphone began with nothing at all.
    expect(isOver([0, ...fan, ...steps(0.3, 1), ...fan, ...fan])).toBe(true);
});

it('stops when the learner has finished, not in a short pause', () => {
    const voice = [...steps(0, 1), ...steps(0.2, 1)];
    expect(isOver(voice)).toBe(false);
    expect(isOver([...voice, ...steps(0, 1.4)])).toBe(false);
    expect(isOver([...voice, ...steps(0, 1.5)])).toBe(true);
    // Before the first word there is more time.
    expect(isOver(steps(0, 7.9))).toBe(false);
    expect(isOver(steps(0, 8))).toBe(true);
});

it('turns the rate of the microphone into 16 kHz', async () => {
    const rendered = new Float32Array([1, 2]);
    const made: unknown[] = [];
    const copied = vi.fn();
    vi.stubGlobal(
        'OfflineAudioContext',
        class {
            constructor(...args: unknown[]) {
                made.push(args);
            }
            createBuffer(...args: unknown[]) {
                made.push(args);
                return { copyToChannel: copied };
            }
            createBufferSource = () => ({ connect() {}, start() {} });
            startRendering = async () => ({ getChannelData: () => rendered });
        },
    );
    const samples = new Float32Array(48_000);
    expect(await toSpeechRate(samples, 48_000)).toBe(rendered);
    expect(made).toEqual([
        [1, 16_000, 16_000],
        [1, 48_000, 48_000],
    ]);
    expect(copied).toHaveBeenCalled();
    expect(await toSpeechRate(samples, 16_000)).toBe(samples);
});

it('draws any recording with the same number of bars', () => {
    expect(levelsOf(tone(0.12), speechRate)).toHaveLength(3);
    expect(barsOf([0.1, 0.2, 0.1, 0.4], 2)).toEqual([0.5, 1]);
    expect(barsOf([0.2], 3)).toEqual([1, 1, 1]);
    expect(barsOf([], 2)).toEqual([0, 0]);
});
