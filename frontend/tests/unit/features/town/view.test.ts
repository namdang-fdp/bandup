import { PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import { createPlayer, stepPlayer } from '@/features/town/engine/player';
import { createView } from '@/features/town/engine/view';
import { BODY, type Place } from '@/features/town/engine/walk';
import { yardPlace } from './fixtures';

const FRAME = 1 / 60;
const camera = new PerspectiveCamera();
const behind = { yaw: 0, pitch: 0.3, zoom: 5.4 };
/** Looking from the wall's side, so the wall is behind the camera. */
const towardsWall = { ...behind, yaw: Math.PI };

it('starts behind the player at the chosen distance', () => {
    const player = createPlayer(yardPlace);
    const view = createView(player, behind.zoom);
    expect(view.follow(camera, player, behind, FRAME, yardPlace)).toBe(5.4);
    expect(camera.position.z).toBeCloseTo(player.z + 5.4 * Math.cos(0.3));
    expect(camera.position.y).toBeGreaterThan(2);
});

it('comes in at once when a house is in the way, and backs out slowly', () => {
    const player = { ...createPlayer(yardPlace), x: -3, z: -4 };
    const view = createView(player, behind.zoom);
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
    const view = createView(player, 26);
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
        const view = createView(player, behind.zoom);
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
