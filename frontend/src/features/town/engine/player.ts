import { collide, type Place } from './walk';

export const WALK = 1.9;
const RUN = 3.6;
const JUMP = 3.1;
const GRAVITY = 9.8;

export type Input = { x: number; z: number; run: boolean; jump: boolean };

export function createPlayer({ spawn, groundAt }: Place) {
    const { x, z, face } = spawn;
    return {
        x,
        z,
        /** Height of the ground underfoot, and height above it. */
        y: groundAt(x, z),
        air: 0,
        /** Upward speed. */
        rise: 0,
        speed: 0,
        face,
        /** Grows with the distance walked; every half turn is a step. */
        stride: 0,
        /** 0 standing, 1 walking: how much the limbs swing. */
        pace: 0,
    };
}

export type PlayerState = ReturnType<typeof createPlayer>;

/** How much of the way to cover in `dt`, whatever the frame rate. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export function stepPlayer(
    player: PlayerState,
    input: Input,
    yaw: number,
    elapsed: number,
    place: Place,
) {
    // A slow frame or a hidden tab must not throw the player across the map.
    const dt = Math.min(elapsed, 0.05);
    const going = input.x !== 0 || input.z !== 0;
    const topSpeed = input.run ? RUN : WALK;
    player.speed +=
        ((going ? topSpeed : 0) - player.speed) * ease(going ? 9 : 13, dt);
    if (going) {
        const turn = Math.atan2(input.x, input.z) + yaw - player.face;
        // The short way round
        player.face +=
            Math.atan2(Math.sin(turn), Math.cos(turn)) * ease(11, dt);
    }

    const { x, z } = player;
    const reach = player.speed * dt;
    [player.x, player.z] = collide(
        place,
        x + Math.sin(player.face) * reach,
        z + Math.cos(player.face) * reach,
    );
    const moved = Math.hypot(player.x - x, player.z - z);
    player.y += (place.groundAt(player.x, player.z) - player.y) * ease(16, dt);

    if (input.jump && player.air === 0) player.rise = JUMP;
    player.rise -= GRAVITY * dt;
    player.air = Math.max(0, player.air + player.rise * dt);
    const landed = player.air === 0 && player.rise < -1.5;
    if (player.air === 0) player.rise = 0;

    // Feet follow the real distance, so they never slide or march against a wall.
    const steps = Math.floor(player.stride / Math.PI);
    player.stride += moved * (input.run ? 4.6 : 6.2);
    const stepped =
        player.air === 0 &&
        moved > 0.001 &&
        Math.floor(player.stride / Math.PI) !== steps;
    player.pace = dt && Math.min(1, moved / dt / WALK);
    return { stepped, landed };
}
