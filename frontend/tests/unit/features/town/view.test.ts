import { PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createPlayer, stepPlayer } from '@/features/town/engine/player';
import { createView } from '@/features/town/engine/view';
import { BODY, type Place } from '@/features/town/engine/walk';
import { roomPlace, yardPlace } from './fixtures';

const FRAME = 1 / 60;
const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
const behind = { yaw: 0, pitch: 0.3, zoom: 5.4 };
/** Looking from the wall's side, so the wall is behind the camera. */
const towardsWall = { ...behind, yaw: Math.PI };

it('starts behind the player at the chosen distance', () => {
    const player = createPlayer(yardPlace);
    const view = createView();
    expect(view.follow(camera, player, behind, FRAME, yardPlace)).toBe(5.4);
    expect(camera.position.z).toBeCloseTo(player.z + 5.4 * Math.cos(0.3));
    expect(camera.position.y).toBeGreaterThan(2);
});

it('comes in at once when a house is in the way, and backs out slowly', () => {
    const player = { ...createPlayer(yardPlace), x: -3, z: -4 };
    const view = createView();
    const near = view.follow(camera, player, towardsWall, FRAME, yardPlace);
    expect(near).toBeLessThan(3);
    const next = view.follow(camera, player, behind, FRAME, yardPlace);
    expect(next).toBeGreaterThan(near);
    expect(next).toBeLessThan(near + 0.5);
    for (let i = 0; i < 180; i++)
        view.follow(camera, player, behind, FRAME, yardPlace);
    expect(view.follow(camera, player, behind, FRAME, yardPlace)).toBeCloseTo(
        5.4,
        1,
    );
});

it('never goes under the ground', () => {
    const player = createPlayer(yardPlace);
    const view = createView();
    view.follow(camera, player, { ...behind, pitch: -0.3 }, FRAME, yardPlace);
    expect(camera.position.y).toBeGreaterThan(0.2);
});

it.each([1, 3, 10, 20, 30])(
    'leaves a wall you walk along, turning %d degrees, without a jerk',
    (degrees) => {
        const wall: Place = {
            ...yardPlace,
            spawn: { x: 1 - BODY, z: 0, face: Math.PI, yaw: 0 },
            edge: { x0: -50, x1: 50, z0: -50, z1: 50 },
            boxes: [[1, 2, -30, 30, 5]],
            circles: [],
        };
        const player = createPlayer(wall);
        const view = createView();
        const keys = { x: 0, z: -1, run: false, jump: false, use: false };
        const distances: number[] = [];
        for (let i = 0; i < 150; i++) {
            // Half a second along the wall, then a turn of a quarter second
            const turned = Math.min(1, Math.max(0, i - 30) / 15);
            const yaw = (turned * degrees * Math.PI) / 180;
            stepPlayer(player, keys, yaw, FRAME, wall);
            distances.push(
                view.follow(camera, player, { ...behind, yaw }, FRAME, wall),
            );
        }
        // Closer than this the character is hidden
        expect(Math.min(...distances)).toBeGreaterThan(0.95);
        const jumps = distances.slice(1).map((d, i) => distances[i] - d);
        expect(Math.max(...jumps)).toBeLessThan(1);
    },
);

const far = { ...behind, zoom: 26 };
/** The room lets the camera out 1.5 m, less the space it keeps behind it. */
const OUT = (4 + 1.5) / Math.cos(behind.pitch) - 0.25;

it('is with the player at once in another place', () => {
    const player = { ...createPlayer(yardPlace), x: -3, z: -4 };
    const view = createView();
    view.follow(camera, player, towardsWall, FRAME, yardPlace);
    Object.assign(player, { x: 0, y: 0, z: 0 });
    expect(view.follow(camera, player, far, FRAME, roomPlace)).toBeCloseTo(OUT);
    expect(camera.position.x).toBeCloseTo(0);
});

it('stays by the room when zoomed far out, and goes back out after it', () => {
    const player = createPlayer(roomPlace);
    const field: Place = { ...roomPlace, room: undefined };
    const view = createView();
    for (let i = 0; i < 60; i++)
        view.follow(camera, player, far, FRAME, roomPlace);
    expect(camera.position.z).toBeGreaterThan(4);
    expect(camera.position.z).toBeLessThan(4 + 1.5);
    expect(view.follow(camera, player, far, FRAME, field)).toBeCloseTo(26);
});

it.each([
    [-4.6, 0],
    [4.6, 3.6],
    [0, -3.6],
])('keeps you in the picture at %d, %d, zoomed far out', (x, z) => {
    const player = { ...createPlayer(roomPlace), x, z };
    camera.updateProjectionMatrix();
    for (let i = 0; i < 24; i++) {
        const look = { ...far, yaw: (i * Math.PI) / 12 };
        createView().follow(camera, player, look, FRAME, roomPlace);
        camera.updateMatrixWorld();
        const seen = new Vector3(x, 1, z).project(camera);
        expect(Math.max(Math.abs(seen.x), Math.abs(seen.y))).toBeLessThan(0.8);
    }
});
