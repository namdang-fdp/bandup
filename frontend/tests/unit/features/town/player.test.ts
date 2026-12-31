import { expect, it } from 'vitest';
import { HIP } from '@/features/town/engine/body';
import {
    arrive,
    createPlayer,
    stepPlayer,
    type Input,
    type PlayerState,
} from '@/features/town/engine/player';
import {
    tileAt,
    type Place,
    type PlaceName,
} from '@/features/town/engine/walk';
import { yardPlace } from './fixtures';

const FRAME = 1 / 60;
const idle: Input = { x: 0, z: 0, run: false, jump: false, use: false };
const forward = { ...idle, z: -1 };

/** An open field, so nothing but the rules decides where you end up. */
const field: Place = {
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

/** A bench against a house, on a pavement, with you in front of it. */
const benched: Place = {
    ...field,
    spawn: { x: 0.1, z: 0.6, face: Math.PI, yaw: 0 },
    boxes: [
        [-2, 2, -3, -0.2, 5],
        [-0.7, 0.7, -0.2, 0.2, 0.45],
    ],
    uses: [{ kind: 'seat', height: 0.45, x: 0, z: 0, face: 0 }],
    groundAt: () => 0.13,
};
const use: Input = { ...idle, use: true };
const once = (player: PlayerState, input: Input, place = benched) =>
    stepPlayer(player, input, 0, FRAME, place);
function sitting() {
    const player = createPlayer(benched);
    once(player, use);
    return player;
}

it('sits the way the seat faces', () => {
    const player = createPlayer(benched);
    expect(once(player, idle).offer).toBe('sit');
    expect(once(player, use).offer).toBe('stand');
    play(idle, 1, player, benched);
    expect(player).toMatchObject({ x: 0, z: 0, face: 0, pace: 0 });
    // Hips on the seat
    expect(player.y + HIP).toBeCloseTo(0.13 + 0.45 + 0.05);
});

it.each([
    ['E', use],
    ['a walking key', { ...idle, x: 1 }],
])('gets up with %s where it stood before', (_, input) => {
    const player = sitting();
    play(idle, 0.5, player, benched);
    expect(once(player, input).offer).toBe('sit');
    expect(player.seat).toBeUndefined();
    // At most the first step away from there
    expect(Math.hypot(player.x - 0.1, player.z - 0.6)).toBeLessThan(0.02);
    play(idle, 1, player, benched);
    expect(player.y).toBeCloseTo(0.13);
});

it('stays seated while the key it came with is still down', () => {
    const player = createPlayer(benched);
    player.speed = 1.9;
    once(player, { ...forward, use: true });
    play(forward, 1, player, benched);
    // Its speed is gone too, or it would slide when it gets up
    expect(player).toMatchObject({ x: 0, z: 0, speed: 0 });
    once(player, idle);
    once(player, forward);
    expect(player.seat).toBeUndefined();
});

it('does not jump from a seat', () => {
    const player = sitting();
    const { top, landed } = play({ ...idle, jump: true }, 1, player, benched);
    expect([top, landed]).toEqual([0, 0]);
    expect(player.seat).toBeDefined();
});

it('does not sit down in mid-air', () => {
    const player = createPlayer(benched);
    play({ ...idle, jump: true }, 0.2, player, benched);
    once(player, use);
    expect(player.seat).toBeUndefined();
});

const doorway = (to: PlaceName): Place => ({
    ...field,
    uses: [{ kind: 'door', to, ...field.spawn }],
});

it.each([
    ['cafe', 'enter'],
    ['alley', 'leave'],
] as const)('offers the door to %s and goes there on E', (to, offer) => {
    const place = doorway(to);
    const player = createPlayer(place);
    expect(once(player, idle, place)).toMatchObject({ offer, door: undefined });
    expect(once(player, use, place).door).toBe(to);
    expect(once(player, idle, place).door).toBeUndefined();
});

it('ignores the door in mid-air', () => {
    const place = doorway('cafe');
    const player = { ...createPlayer(place), air: 0.3 };
    expect(once(player, use, place).door).toBeUndefined();
});

it('arrives standing, with nothing left over', () => {
    const player = sitting();
    Object.assign(player, { tile: 3, speed: 3, air: 0.2, rise: 1, pace: 1 });
    const at = { x: 4, z: 5, face: 1, yaw: 2 };
    arrive(player, { ...benched, arrive: at });
    expect(player).toMatchObject({ x: 4, z: 5, face: 1, y: 0.13 });
    expect(player).toMatchObject({ speed: 0, air: 0, rise: 0, pace: 0 });
    expect([player.seat, player.tile]).toEqual([undefined, undefined]);
});

it('arrives where a place starts when it names nowhere else', () => {
    const player = createPlayer(field);
    arrive(player, benched);
    expect(player).toMatchObject({ x: 0.1, z: 0.6, face: Math.PI });
});

it('offers nothing in the open', () => {
    expect(once(createPlayer(field), idle, field).offer).toBeUndefined();
});

/** Three squares in a row, with road before and after. */
const chalked: Place = {
    ...field,
    spawn: { x: 0, z: 0, face: Math.PI, yaw: 0 },
    uses: [0, 1, 2].map((note) => ({
        kind: 'tile',
        note,
        x: 0,
        z: -1 - note * 0.62,
        face: 0,
    })),
};
function hop(moves: (player: PlayerState, i: number) => Input | undefined) {
    const player = createPlayer(chalked);
    const notes: number[] = [];
    for (let i = 0; i < 600; i++) {
        const input = moves(player, i);
        if (!input) break;
        const { tile } = stepPlayer(player, input, 0, FRAME, chalked);
        if (tile !== undefined) notes.push(tile);
    }
    return notes;
}

it('plays each tile once as you walk over them', () => {
    expect(hop(({ z }) => (z > -2.2 ? forward : idle))).toEqual([0, 1, 2]);
});

it('plays only the tile you land on', () => {
    let jumped = false;
    const notes = hop((player) => {
        // From the first square, fast enough to clear the second
        const jump = !jumped && player.z < -0.95;
        jumped ||= jump;
        if (jumped && !jump && player.air === 0) return undefined;
        return { ...forward, jump };
    });
    expect(notes).toEqual([0, 2]);
});

it('plays a tile again after leaving it', () => {
    let back = false;
    const notes = hop(({ x, z }) => {
        back ||= z < -1.6;
        if (back && z > -1.1) return undefined;
        // Turning around takes you off the line, so steer back to it.
        return back ? { ...idle, x: -x * 4, z: 1 } : forward;
    });
    expect(notes).toEqual([0, 1, 0]);
});

it('plays a square to its corners, and nothing outside', () => {
    expect(tileAt(chalked, 0.27, -1.27)).toBe(0);
    expect(tileAt(chalked, 0, -1.35)).toBe(1);
    expect(tileAt(chalked, 0.35, -1)).toBeUndefined();
    expect(tileAt(chalked, 0, 0)).toBeUndefined();
});

it('goes at a share of the usual speed when the map says so', () => {
    const far = (quick?: number) => {
        const player = createPlayer(field);
        const from = player.z;
        for (let i = 0; i < 120; i++)
            stepPlayer(player, forward, 0, FRAME, field, quick);
        return Math.abs(player.z - from);
    };
    expect(far(0.5)).toBeCloseTo(far() / 2, 1);
});
