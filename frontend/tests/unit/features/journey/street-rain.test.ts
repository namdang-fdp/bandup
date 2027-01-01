import { describe, expect, it } from 'vitest';
import {
    inkOf,
    shower,
    soak,
    WARNING,
    WASH,
} from '@/features/journey/street/play-3/logic/rain';

const open = { dry: false, pours: false };

describe('the rain on the words', () => {
    it('takes a word faster when it pours, one for a puddle, none under a roof', () => {
        expect(soak(1, 6, open, 1)).toBeCloseTo(1 + WASH.drizzle);
        expect(soak(1, 6, { ...open, pours: true }, 1)).toBeCloseTo(
            1 + WASH.pour,
        );
        expect(soak(1, 6, { ...open, splash: true }, 0)).toBe(2);
        expect(soak(1, 6, { dry: true, pours: true }, 10)).toBe(1);
        // Not even a storm takes more than there is.
        expect(soak(5.9, 6, { ...open, pours: true, splash: true }, 9)).toBe(6);
    });

    it('takes one word after another, not in the order you read them', () => {
        expect(inkOf(0, 6)).toEqual([1, 1, 1, 1, 1, 1]);
        expect(inkOf(6, 6)).toEqual([0, 0, 0, 0, 0, 0]);
        const ink = inkOf(2.5, 6);
        expect(ink.filter((each) => each === 0)).toHaveLength(2);
        expect(ink.filter((each) => each === 1)).toHaveLength(3);
        expect(ink).not.toEqual([0, 0, 0.5, 1, 1, 1]);
        // What is gone stays gone.
        inkOf(4, 6).forEach((each, i) =>
            expect(each).toBeLessThanOrEqual(ink[i]),
        );
    });

    it('thunders before it pours, and pours more in every round', () => {
        const part = [0, 1, 2].map((round) => {
            let [pours, before] = [0, 0];
            for (let time = 0; time < 60; time += 0.05) {
                const now = shower(round, time);
                if (now === 'thunder') before += 0.05;
                if (now === 'pour') {
                    expect(before).toBeGreaterThan(WARNING - 0.1);
                    pours += 0.05;
                } else if (now === 'drizzle') before = 0;
            }
            return pours;
        });
        expect(part[0]).toBeLessThan(part[1]);
        expect(part[1]).toBeLessThan(part[2]);
        expect(shower(0, 0)).toBe('drizzle');
    });
});
