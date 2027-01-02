import { expect, test } from 'vitest';
import {
    barsOf,
    isOver,
    join,
    levelsOf,
    maxSeconds,
    speechRate,
    toWav,
    trim,
} from '~/features/listening/recording';
import { spanOf } from '~/features/listening/span';

const silence = (seconds: number) => new Int16Array(seconds * speechRate);
const voice = (seconds: number) =>
    silence(seconds).map((_, i) => 8000 * Math.sin(i / 5));

test('the file is what the server accepts', () => {
    const wav = Buffer.from(toWav(Int16Array.of(0, 1, -2, 32767)));
    expect(wav.length).toBe(44 + 8);
    expect(wav.toString('latin1', 0, 4)).toBe('RIFF');
    expect(wav.readUInt32LE(4)).toBe(wav.length - 8);
    expect(wav.toString('latin1', 8, 16)).toBe('WAVEfmt ');
    // PCM, one channel, 16 kHz, 16 bits.
    expect([20, 22, 32, 34].map((at) => wav.readUInt16LE(at))).toEqual([
        1, 1, 2, 16,
    ]);
    expect(wav.readUInt32LE(24)).toBe(16_000);
    expect(wav.readUInt32LE(28)).toBe(32_000);
    expect(wav.readUInt32LE(40)).toBe(8);
    expect([44, 46, 48, 50].map((at) => wav.readInt16LE(at))).toEqual([
        0, 1, -2, 32767,
    ]);
});

test('silence around the voice is cut, but not close to it', () => {
    const sound = trim(join([silence(3), voice(2), silence(4)]));
    expect(sound.length / speechRate).toBeCloseTo(3, 1);
});

test('a long recording stays within what the server accepts', () => {
    const wav = toWav(trim(voice(maxSeconds + 5)));
    expect(wav.length).toBeLessThanOrEqual(645_000);
    expect(wav.length).toBe(44 + maxSeconds * speechRate * 2);
});

test('it stops after the last word, or when nobody speaks', () => {
    const over = (...pieces: Int16Array[]) => isOver(levelsOf(join(pieces)));
    expect(over(silence(1), voice(1), silence(1))).toBe(false);
    expect(over(silence(1), voice(1), silence(1.6))).toBe(true);
    expect(over(silence(7))).toBe(false);
    expect(over(silence(8))).toBe(true);
});

test('there are always as many bars, also for nothing', () => {
    expect(barsOf([], 4)).toEqual([0, 0, 0, 0]);
    expect(barsOf([0.1, 0.2], 4)).toEqual([0.5, 0.5, 1, 1]);
});

test('a sentence is played with a little room, and without its neighbours', () => {
    const marks = [
        { startMs: 0, endMs: 2000 },
        { startMs: 2100, endMs: 4000 },
        { startMs: null, endMs: null },
        { startMs: 7000, endMs: 9000 },
    ];
    expect(spanOf(marks, 0)).toEqual({ start: 0, end: 2.1 });
    expect(spanOf(marks, 1)).toEqual({ start: 2, end: 4.25 });
    expect(spanOf(marks, 2)).toEqual({ start: 4, end: 7 });
    expect(spanOf(marks, 3)).toEqual({ start: 6.85, end: 9.25 });
});
