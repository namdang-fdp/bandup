import { expect, it } from 'vitest';
import {
    createPlayer,
    stepPlayer,
    type Input,
} from '@/features/town/engine/player';
import { yardPlace } from '@/features/town/maps/yard';

const FRAME = 1 / 60;
const idle: Input = { x: 0, z: 0, run: false, jump: false };
const forward = { ...idle, z: -1 };

/** An open field, so nothing but the rules decides where you end up. */
const field = {
    ...yardPlace,
    edge: { x0: -1000, x1: 1000, z0: -1000, z1: 1000 },
    boxes: [],
    circles: [],
    groundAt: () => 0,
};

function play(
    input: Input,
    seconds: number,
    player = createPlayer(field),
    place = field,
) {
    const steps = { stepped: 0, landed: 0, top: 0 };
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
        const { stepped, landed } = stepPlayer(player, input, 0, FRAME, place);
        if (stepped) steps.stepped++;
        if (landed) steps.landed++;
        steps.top = Math.max(steps.top, player.air);
    }
    return { player, ...steps };
}

it.each([
    [false, 1.9],
    [true, 3.6],
])('running %s settles at %d a second, away from the camera', (run, speed) => {
    const { player } = play({ ...forward, run }, 2);
    expect(player.speed).toBeCloseTo(speed, 1);
    const from = player.z;
    play({ ...forward, run }, 1, player);
    expect(from - player.z).toBeCloseTo(speed, 1);
});

it('walks where the camera looks', () => {
    const player = createPlayer(field);
    for (let i = 0; i < 120; i++)
        stepPlayer(player, forward, Math.PI / 2, FRAME, field);
    expect(player.x).toBeLessThan(field.spawn.x - 3);
});

it('stops when the keys are released', () => {
    const { player } = play(forward, 2);
    play(idle, 1, player);
    expect(player.speed).toBeLessThan(0.01);
});

it('moves at most one short step after a long pause', () => {
    const { player } = play({ ...forward, run: true }, 2);
    const from = player.z;
    stepPlayer(player, { ...forward, run: true }, 0, 600, field);
    expect(from - player.z).toBeGreaterThan(0);
    expect(from - player.z).toBeLessThanOrEqual(0.181);
});

it('jumps about half a metre, once', () => {
    // Space is held for as long as the jump lasts.
    const { player, top } = play({ ...idle, jump: true }, 0.5);
    expect(top).toBeGreaterThan(0.4);
    expect(top).toBeLessThan(0.5);
    const { landed } = play(idle, 1, player);
    expect(landed).toBe(1);
    expect(player.air).toBe(0);
});

it('steps in time with the distance walked', () => {
    const { stepped } = play(forward, 3);
    expect(stepped).toBeGreaterThanOrEqual(9);
    expect(stepped).toBeLessThanOrEqual(12);
});

it('makes no steps while pushing against a wall', () => {
    const wall = { ...field, edge: { ...field.edge, z0: field.spawn.z } };
    expect(play(forward, 3, createPlayer(wall), wall).stepped).toBe(0);
});

it('stands still in a frame that took no time', () => {
    const { player } = play(forward, 1);
    stepPlayer(player, forward, 0, 0, field);
    expect(player.pace).toBe(0);
});
