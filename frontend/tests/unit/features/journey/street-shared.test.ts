import { Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { solid } from '@/features/journey/street/data/parts';
import {
    onStreet,
    shut,
    spots,
    START,
} from '@/features/journey/street/data/street';
import { collide } from '@/features/town/engine/walk';
import { away, explore, squeezes } from '../town/map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

const { place } = onStreet();
const open = explore(place);
const reached = (known: typeof open, { x, z }: { x: number; z: number }) =>
    known.spots.some((each) => away({ x, z }, each) < 0.15);

describe('the street that all chapters share', () => {
    it('has no way out and no gap to get stuck in', () => {
        expect(open.escape).toBeUndefined();
        expect(squeezes(place, open)).toEqual([]);
    });

    it.each(Object.entries(spots))('lets you stand at %s', (_, spot) =>
        expect(reached(open, spot)).toBe(true),
    );

    it('is shut where its doors are shut', () => {
        const boxes = [...place.boxes, ...Object.values(shut)];
        const known = explore({ ...place, boxes });
        expect(reached(known, spots.shop)).toBe(false);
        expect(reached(known, spots.plaza)).toBe(false);
        expect(reached(known, spots.booth)).toBe(true);
    });

    it('takes things of a chapter, and leaves out what it does not want', () => {
        const mine = onStreet({
            add: [solid(2, 2.4, -2.5, 2.7, 2)],
            without: ['bike', 'vendor'],
            puddles: [],
        });
        const known = explore(mine.place);
        expect(reached(known, START)).toBe(true);
        expect(reached(known, spots.machine)).toBe(false);
        expect(mine.puddles).toEqual([]);
        expect(mine.toys.map(({ id }) => id)).not.toContain('bike');
        // Where the noodle seller stands, if they are there
        const seller = [27.87, -2.1] as const;
        expect(collide(place, ...seller)).not.toEqual([...seller]);
        expect(collide(mine.place, ...seller)).toEqual([...seller]);
    });
});
