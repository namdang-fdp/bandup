import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createRandom } from '@/features/town/engine/batch';
import {
    BODY,
    clearDistance,
    collide,
    hiddenSides,
    nearby,
    type Place,
    type Use,
} from '@/features/town/engine/walk';
import { roomPlace, yardPlace } from './fixtures';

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

const outdoors = (boxes: Place['boxes']): Place => ({
    ...yardPlace,
    edge: { x0: -50, x1: 50, z0: -50, z1: 50 },
    boxes,
    circles: [],
});
const lean = (pitch: number) =>
    new Vector3(0, Math.sin(pitch), Math.cos(pitch));
/** Hangs three metres up, over the way from x -2 to 2. */
const balcony = outdoors([[-2, 2, -1, 0, 3.85, 3]]);

it('lets walkers under a balcony', () => {
    expect(collide(balcony, 0, -0.5)).toEqual([0, -0.5]);
});

it('keeps the camera out of a balcony but lets it pass below', () => {
    const eyes = new Vector3(0, 1.05, -2.5);
    expect(clearDistance(balcony, eyes, lean(1), 5.4)).toBeLessThan(3);
    expect(clearDistance(balcony, eyes, lean(0.3), 5.4)).toBe(5.4);
});

it('keeps the camera back along a wall the walker brushes past', () => {
    const wall = outdoors([[1, 2, -20, 20, 5]]);
    const eyes = new Vector3(1 - BODY, 1.05, 0);
    expect(clearDistance(wall, eyes, lean(0.3), 5.4)).toBe(5.4);
});

it('lets the camera step 1.5 m out of a room, whatever stands in it', () => {
    const shelves = { ...roomPlace, boxes: [[-1, 1, 1, 2, 3]] as const };
    const eyes = new Vector3(0, 1, 0);
    const clear = clearDistance(shelves, eyes, new Vector3(0, 0, 1), 20);
    expect(clear).toBeCloseTo(4 + 1.5);
});

it('keeps the camera under the ceiling', () => {
    const eyes = new Vector3(0, 1, 0);
    const clear = clearDistance(roomPlace, eyes, new Vector3(0, 1, 0), 20);
    expect(clear).toBeCloseTo(3 - 0.15 - 1);
});

it.each([
    [0, 0, []],
    [0, 3.7, []],
    [0, 3.85, ['front']],
    // Deep things stand along the back wall, so it goes sooner.
    [0, -3.2, []],
    [0, -3.3, ['back']],
    [4.85, 0, ['right']],
    [-4.85, 0, ['left']],
    [6, 5, ['front', 'right']],
])('from %d, %d hides the walls in between: %j', (x, z, walls) => {
    const hidden = hiddenSides(roomPlace.room!, { x, z });
    expect(
        Object.entries(hidden)
            .filter(([, hides]) => hides)
            .map(([side]) => side)
            .sort(),
    ).toEqual(walls);
});

const seat = (x: number, z = 0): Use => ({
    kind: 'seat',
    height: 0.45,
    x,
    z,
    face: 0,
});
const door: Use = { kind: 'door', to: 'cafe', x: 0, z: 0, face: 0 };
const stand: Use = { kind: 'stand', name: 'maggie', x: 0, z: 0, face: 0 };
const having = (...uses: Use[]) => ({ ...outdoors([]), uses });

it('notices the nearest seat within a metre', () => {
    const [left, right] = [seat(0), seat(1.5)];
    const place = having(left, right);
    expect(nearby(place, -0.9, 0)).toBe(left);
    expect(nearby(place, -1.1, 0)).toBeUndefined();
    expect(nearby(place, 0.7, 0)).toBe(left);
    expect(nearby(place, 0.8, 0)).toBe(right);
});

it('puts a door before a seat, but only right in front of it', () => {
    const chair = seat(0.6);
    const place = having(chair, door);
    expect(nearby(place, 0.7, 0)).toBe(door);
    expect(nearby(place, 0.8, 0)).toBe(chair);
});

it('says nothing about a spot kept for a neighbour', () => {
    expect(nearby(having(stand), 0, 0)).toBeUndefined();
});
