import { expect, it } from 'vitest';
import { railOf } from '@/features/blog/utils/rail';

it('steps in and out with the headings and knows where each one ends', () => {
    const rail = railOf([
        { x: 2, top: 6, bottom: 26 },
        { x: 14, top: 42, bottom: 62 },
        { x: 2, top: 78, bottom: 98 },
    ]);
    expect(rail.path).toBe('M2 6L2 26L14 42L14 62L2 78L2 98');
    // 12 to the side and 16 down are 20 along the line.
    expect(rail.entries.map(({ end }) => end)).toEqual([20, 60, 100]);
    expect(rail).toMatchObject({ width: 18, height: 98 });
});

it('is nothing without headings', () => {
    expect(railOf([])).toMatchObject({ path: '', height: 0, entries: [] });
});
