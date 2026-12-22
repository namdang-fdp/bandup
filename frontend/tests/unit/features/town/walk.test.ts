import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createRandom } from '@/features/town/engine/batch';
import { BODY, clearDistance, collide } from '@/features/town/engine/walk';
import { yardPlace } from '@/features/town/maps/yard';

const { spawn, edge, boxes, circles } = yardPlace;

it('never lets a 150,000-step random walk into anything solid or past the edge', () => {
    const random = createRandom(1);
    let { x, z } = spawn;
    let turn = 0;
    let inside = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 150_000; i++) {
        if (i % 40 === 0) turn = random(0, Math.PI * 2);
        // The longest step there is: running through the slowest frame
        [x, z] = collide(
            yardPlace,
            x + Math.sin(turn) * 0.18,
            z + Math.cos(turn) * 0.18,
        );
        seen.add(`${Math.floor(x / 4)},${Math.floor(z / 4)}`);
        const hit =
            boxes.some(
                ([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1,
            ) ||
            circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r) ||
            x < edge.x0 ||
            x > edge.x1 ||
            z < edge.z0 ||
            z > edge.z1;
        if (hit) inside++;
    }
    expect(inside).toBe(0);
    // It went everywhere: 6 by 4 squares cover the yard.
    expect(seen.size).toBe(24);
});

it('starts clear of everything', () => {
    expect(collide(yardPlace, spawn.x, spawn.z)).toEqual([spawn.x, spawn.z]);
});

it('slides along a wall instead of sticking', () => {
    const [, , , front] = boxes[0];
    const [x, z] = collide(yardPlace, -3.1, front + BODY - 0.1);
    expect(x).toBeCloseTo(-3.1);
    expect(z).toBeCloseTo(front + BODY);
});

it('stops the camera at the tall wall but not at the low one', () => {
    const back = new Vector3(0, 0.1, -1).normalize();
    const atTall = new Vector3(-3, 1.05, -4);
    expect(clearDistance(yardPlace, atTall, back, 5.4)).toBeLessThan(2.8);
    const atLow = new Vector3(7, 1.05, 3);
    expect(clearDistance(yardPlace, atLow, back, 5.4)).toBe(5.4);
});
