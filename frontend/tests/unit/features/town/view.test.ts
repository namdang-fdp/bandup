import { PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import { createPlayer } from '@/features/town/engine/player';
import { createView } from '@/features/town/engine/view';
import { yardPlace } from '@/features/town/maps/yard';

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
