import { describe, expect, it } from 'vitest';
import {
    mouthAt,
    visemeNames,
    type Viseme,
} from '@/features/speaking/stage/lips';

// "mama": closed, open, closed, open.
const mama: Viseme[] = [
    [0, 0],
    [21, 100],
    [2, 220],
    [21, 420],
    [2, 540],
    [0, 760],
];
const sum = (weights: Record<string, number>) =>
    Object.values(weights).reduce((all, weight) => all + weight, 0);

describe('the mouth', () => {
    it('closes for an m and opens for an a', () => {
        expect(mouthAt(mama, 140).viseme_PP).toBeGreaterThan(0.95);
        expect(mouthAt(mama, 300).viseme_aa).toBeGreaterThan(0.7);
        expect(mouthAt(mama, 300).viseme_PP ?? 0).toBe(0);
        expect(mouthAt(mama, 450).viseme_PP).toBeGreaterThan(0.95);
    });

    it('is at rest before, between and after the words', () => {
        expect(mouthAt(mama, 0)).toEqual({});
        expect(mouthAt(mama, 900)).toEqual({});
        expect(mouthAt([], 100)).toEqual({});
    });

    it('never jumps and never opens twice at once', () => {
        let before = mouthAt(mama, 0);
        for (let ms = 1; ms <= 1000; ms++) {
            const now = mouthAt(mama, ms);
            expect(sum(now)).toBeLessThanOrEqual(1.0001);
            for (const name of visemeNames)
                expect(
                    Math.abs((now[name] ?? 0) - (before[name] ?? 0)),
                ).toBeLessThan(0.07);
            before = now;
        }
    });

    it('knows every number that Azure sends and ignores others', () => {
        for (let id = 1; id <= 21; id++)
            expect(sum(mouthAt([[id, 0]], 200))).toBeGreaterThan(0.7);
        expect(mouthAt([[99, 0]], 200)).toEqual({});
    });
});
