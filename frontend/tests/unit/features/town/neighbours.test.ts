import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { buildBody, MAGGIE } from '@/features/town/engine/body';
import { createMaggie, type Point } from '@/features/town/engine/neighbours';

const size = ({ attributes }: BufferGeometry) => attributes.position.count / 3;

it('leaves the player as they were', () => {
    const { torso, head, leg, arm } = buildBody();
    expect([torso, head, leg, arm].map(size)).toEqual([152, 4754, 192, 700]);
});

it('builds Maggie from the same joints, much lighter', () => {
    const { torso, head, leg, arm, book } = buildBody(MAGGIE);
    const all = [torso, head, leg, leg, arm, arm, book];
    expect(all.reduce((sum, part) => sum + size(part), 0)).toBeLessThan(3_800);
});

describe('Maggie', () => {
    const at = { x: 0, z: 0, face: 0 };
    /** Tells how she stands after so many seconds with you there, a tenth at a time. */
    function meet(maggie = createMaggie(at)) {
        return (you: Point | undefined, seconds = 0.1) => {
            let now = maggie.step(0.1, you);
            for (let i = 1; i < Math.round(seconds * 10); i++)
                now = maggie.step(0.1, you);
            return now;
        };
    }
    const ahead = (z: number) => ({ x: 0, z });

    it('waves once when you come near', () => {
        const stay = meet();
        expect(stay(ahead(7)).wave).toBeUndefined();
        expect(stay(ahead(5.9)).wave).toBe(0);
        expect(stay(ahead(5.9)).wave).toBeCloseTo(0.1);
        expect(stay(ahead(5.9), 2).wave).toBeUndefined();
        expect(stay(ahead(3), 20).wave).toBeUndefined();
    });

    it('does not wave again at the edge', () => {
        const stay = meet();
        let waves = 0;
        for (let i = 0; i < 10; i++) {
            if (stay(ahead(5.9)).wave === 0) waves++;
            stay(ahead(5.9), 3);
            stay(ahead(7.9), 3);
        }
        expect(waves).toBe(1);
    });

    it('waves again after you were far, or indoors', () => {
        const stay = meet();
        stay(ahead(5), 3);
        stay(ahead(8.1));
        expect(stay(ahead(5)).wave).toBe(0);
        stay(ahead(5), 3);
        stay(undefined);
        expect(stay(ahead(5)).wave).toBe(0);
    });

    it('turns to you the short way round, and back when you are gone', () => {
        const stay = meet(createMaggie({ ...at, face: Math.PI * 0.9 }));
        const way = -Math.PI * 0.9;
        const you = { x: Math.sin(way) * 3, z: Math.cos(way) * 3 };
        expect(stay(you, 2).turn).toBeCloseTo(Math.PI * 0.2, 1);
        expect(stay(ahead(20), 2).turn).toBeCloseTo(0, 1);
    });

    it('stands still with a hand up when motion is reduced', () => {
        const stay = meet(createMaggie(at, true));
        const beside = { x: 4, z: 0 };
        expect(stay(ahead(8.1)).wave).toBeUndefined();
        for (let i = 0; i < 50; i++)
            expect(stay(beside)).toEqual({ turn: 0, wave: 0 });
        expect(stay(ahead(8.1))).toEqual({ turn: 0, wave: undefined });
    });
});
