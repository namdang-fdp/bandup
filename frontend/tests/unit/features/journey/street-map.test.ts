import { Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
    BAG_BOX,
    BOX,
    branches,
    calls,
    CATCH,
    crates,
    items,
    rests,
    RESUME,
    shut,
    SLIP,
    stands,
    map,
    toys,
    TYRES,
} from '@/features/journey/street/play-2/data/map';
import { gates, START, YARD } from '@/features/journey/street/data/street';
import { within, type Spot } from '@/features/journey/street/logic/spot';
import { collide, type Place } from '@/features/town/engine/walk';
import { away, explore, squeezes } from '../town/map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

const street = map.place;
const closed = (...boxes: Place['boxes'][number][]): Place => ({
    ...street,
    boxes: [...street.boxes, ...boxes],
});
const trail = closed(shut.shop, shut.backDoor, shut.plaza);
const boxAt = (x: number) =>
    [
        x - BOX.half,
        x + BOX.half,
        BOX.z - BOX.half,
        BOX.z + BOX.half,
        BOX.h,
    ] as const;
const inShop = closed(shut.backDoor, shut.plaza, BAG_BOX, boxAt(BOX.from));
const pushed = closed(shut.backDoor, shut.plaza, boxAt(BOX.to));
/** Crates are jumped over. */
const chase = closed();
const known = {
    trail: explore(trail),
    shop: explore(inShop),
    pushed: explore(pushed),
    chase: explore(chase),
};
/** As near as you must come to press E. */
const REACH = 1.2;
const reached = (name: keyof typeof known, spot: Spot, reach = REACH) =>
    known[name].spots.some((each) => away(spot, each) < reach);

it.each(['trail', 'shop', 'pushed', 'chase'] as const)(
    'has no way out: %s',
    (name) => expect(known[name].escape).toBeUndefined(),
);

it.each([
    ['trail', trail],
    ['shop', inShop],
    ['pushed', pushed],
    ['chase', chase],
] as const)('has no gap to get stuck in: %s', (name, place) =>
    expect(squeezes(place, known[name])).toEqual([]),
);

describe('what you must reach', () => {
    it('before the gate', () => {
        for (const spot of [SLIP, TYRES, ...Object.values(gates)])
            expect(reached('trail', spot), JSON.stringify(spot)).toBe(true);
        for (const spot of Object.values(items))
            expect(reached('trail', spot, 0.8)).toBe(false);
        for (const toy of toys)
            expect(reached('trail', toy), toy.id).toBe(true);
    });

    it('in the shop', () => {
        for (const [id, spot] of Object.entries(items))
            expect(reached('shop', spot), id).toBe(true);
        for (const [id, spot] of Object.entries(stands))
            if (id !== 'clock')
                expect(reached('shop', spot, 0.3), id).toBe(true);
        // From its right side, to push it to the left
        expect(reached('shop', { x: BOX.from + 0.5, z: BOX.z }, 0.2)).toBe(
            true,
        );
        // The chase starts when Nam opens the door.
        expect(reached('shop', { x: 32, z: -8 })).toBe(false);
    });

    it('in the chase', () => {
        for (const [name, area] of Object.entries(branches))
            expect(
                known.chase.spots.some(([x, z]) => within(area, { x, z })),
                name,
            ).toBe(true);
        for (const { area } of calls)
            expect(
                known.chase.spots.some(([x, z]) => within(area, { x, z })),
            ).toBe(true);
        expect(reached('chase', CATCH, CATCH.reach / 2)).toBe(true);
    });
});

it('lets Nam run without touching a wall', () => {
    const way = rests.flatMap((rest) => rest.way);
    let from: Spot = way[0];
    for (const to of way.slice(1)) {
        const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);
        for (let i = 0; i <= steps; i++) {
            const x = from.x + ((to.x - from.x) * i) / steps;
            const z = from.z + ((to.z - from.z) * i) / steps;
            const [cx, cz] = collide(chase, x, z);
            expect(Math.hypot(cx - x, cz - z), `${x},${z}`).toBeLessThan(0.01);
        }
        from = to;
    }
});

it('puts you on free ground after a reload', () => {
    const list = [START, YARD, ...Object.values(RESUME).flat()];
    for (const { x, z } of list) {
        const place = closed(...crates.slice(1));
        expect(collide(place, x, z)).toEqual([x, z]);
    }
});
