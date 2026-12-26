import { describe, expect, it } from 'vitest';
import { createResampler } from '@/features/speaking/room/resample';

/** Two seconds of a tone, in pieces like those of a microphone. */
function heard(rate: number, hertz: number) {
    const resample = createResampler(rate);
    const size = Math.round(rate / 20);
    const made: number[] = [];
    for (let piece = 0; piece < 40; piece++)
        made.push(
            ...resample(
                Float32Array.from(
                    { length: size },
                    (_, i) =>
                        0.5 *
                        Math.sin(
                            (2 * Math.PI * hertz * (piece * size + i)) / rate,
                        ),
                ),
            ),
        );
    return made;
}
const loud = (samples: number[]) =>
    Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length) /
    0x7fff;

describe('the sound of the microphone', () => {
    it.each([48_000, 44_100, 16_000, 96_000, 8_000])(
        'becomes 16 kHz from %i Hz without gaps',
        (rate) => {
            const made = heard(rate, 440);
            expect(Math.abs(made.length - 32_000)).toBeLessThan(80);
            // Counted from where it is steady, a tone keeps its loudness and its pitch.
            const steady = made.slice(2000, 30_000);
            expect(loud(steady)).toBeCloseTo(0.5 / Math.SQRT2, 1);
            const rises = steady.filter(
                (x, i) => i && steady[i - 1] < 0 && x >= 0,
            );
            expect(rises.length / (steady.length / 16_000)).toBeCloseTo(
                440,
                -1,
            );
            // No click between two pieces.
            for (const [i, x] of steady.entries())
                if (i) expect(Math.abs(x - steady[i - 1])).toBeLessThan(3200);
        },
    );

    it('loses what would come back as a whistle', () => {
        expect(loud(heard(48_000, 12_000).slice(2000))).toBeLessThan(0.01);
    });
});
