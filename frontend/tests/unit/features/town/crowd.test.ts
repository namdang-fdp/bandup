import { readFileSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';
import {
    BEHIND,
    createCrowd,
    sameSpot,
    toSpot,
    type Walker,
} from '@/features/town/live/crowd';
import { alley } from '@/features/town/maps/alley';
import { cafe } from '@/features/town/maps/cafe';

let now: number;
const crowd = () => createCrowd(() => now);
const at = (x: number, more: Partial<Walker> = {}): Walker => ({
    id: 'an',
    place: 'ALLEY',
    x,
    z: 0,
    face: 0,
    pace: 1,
    air: 0,
    seat: false,
    ...more,
});

beforeEach(() => {
    now = 10_000;
});

it('draws a steady walk between two frames, a moment behind', () => {
    const others = crowd();
    for (let i = 0; i < 6; i++) {
        others.hear([at(i * 0.5)]);
        now += 200;
    }
    now -= 200;
    // 250 ms before the last frame, which was at 2.5
    expect(others.spot('an')!.x).toBeCloseTo(2.5 - (BEHIND / 200) * 0.5);
    now += 100;
    expect(others.spot('an')!.x).toBeCloseTo(2.5 - (150 / 200) * 0.5);
});

it('stands still without news instead of drifting on', () => {
    const others = crowd();
    others.hear([at(0)]);
    now += 200;
    others.hear([at(0.5)]);
    now += BEHIND + 500;
    expect(others.spot('an')).toMatchObject({ x: 0.5, pace: 1 });
    now += 600;
    expect(others.spot('an')).toMatchObject({ x: 0.5, pace: 0 });
});

it('starts a walk after a long rest at once', () => {
    const others = crowd();
    others.hear([at(0, { pace: 0 })]);
    now += 10_000;
    others.hear([at(0.5)]);
    now += BEHIND - 200;
    expect(others.spot('an')!.x).toBeCloseTo(0);
    now += 100;
    expect(others.spot('an')!.x).toBeCloseTo(0.25);
});

it('goes through a door in one step and turns the short way round', () => {
    const others = crowd();
    others.hear([at(0, { face: 3 })]);
    now += 200;
    others.hear([at(0.1, { face: -3 })]);
    now += BEHIND - 100;
    expect(Math.abs(others.spot('an')!.face)).toBeGreaterThan(3);
    now += 100;
    others.hear([at(0.1, { place: 'CAFE' })]);
    now += 150;
    expect(others.spot('an')!.place).toBe('alley');
    now += 100;
    expect(others.spot('an')!.place).toBe('cafe');
});

it('tells who is there only when that changes', () => {
    const others = crowd();
    const listener = vi.fn();
    others.subscribe(listener);
    others.hear([at(0), at(0, { id: 'binh' }), at(0, { id: 'me' })], 'me');
    expect(others.ids()).toEqual(['an', 'binh']);
    others.hear([at(1)]);
    expect(listener).toHaveBeenCalledTimes(1);
    others.hear([at(0, { gone: true })]);
    expect(others.ids()).toEqual(['binh']);
    expect(others.spot('an')).toBeUndefined();
    others.clear();
    others.clear();
    expect(listener).toHaveBeenCalledTimes(3);
});

it('sends nothing new while you stand still', () => {
    const me = { x: 1.2345, z: -2, face: 7, pace: 0.0001, air: 0 };
    const spot = toSpot('alley', me);
    expect(spot).toMatchObject({ x: 1.23, pace: 0, seat: false });
    expect(spot.face).toBeCloseTo(7 - 2 * Math.PI, 2);
    expect(sameSpot(spot, toSpot('alley', { ...me, x: 1.2341 }))).toBe(true);
    expect(sameSpot(spot, toSpot('cafe', me))).toBe(false);
});

it('walks on the ground the server believes in', () => {
    // The server knows only how far the ground reaches.
    const java = readFileSync(
        '../backend/src/main/java/com/bandup/modules/room/enumType/AlleyPlace.java',
        'utf8',
    );
    for (const [name, { edge }] of [
        ['ALLEY', alley],
        ['CAFE', cafe],
    ] as const) {
        const [x0, x1, z0, z1] = new RegExp(`${name}\\(([^)]*)\\)`)
            .exec(java)![1]
            .split(',')
            .map(Number);
        expect(x0).toBeCloseTo(edge.x0);
        expect(x1).toBeCloseTo(edge.x1);
        expect(z0).toBeCloseTo(edge.z0);
        expect(z1).toBeCloseTo(edge.z1);
    }
});
