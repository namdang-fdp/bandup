import { HIP } from './body';
import { collide, nearby, tileAt, type Place, type PlaceName } from './walk';

export const WALK = 1.9;
const RUN = 3.6;
const JUMP = 3.1;
const GRAVITY = 9.8;

export type Input = {
    x: number;
    z: number;
    run: boolean;
    jump: boolean;
    /** True once for every press. */
    use: boolean;
};

/** What the page tells you about the thing in front of you. */
export type Offer = 'sit' | 'stand' | 'enter' | 'leave';

type Seat = {
    /** Where you stood before, so getting up never lands you in a wall. */
    x: number;
    z: number;
    y: number;
    /** You let go of the keys you came with, so the next one means get up. */
    settled: boolean;
};

/** How high above the ground the shadow under a player lies. Paint goes below it, light above. */
export const SHADE = 0.018;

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
        seat: undefined as Seat | undefined,
        /** The square last stood on. Stays while you jump. */
        tile: undefined as number | undefined,
    };
}

export type PlayerState = ReturnType<typeof createPlayer>;

/** Puts the player inside the door of a place, as if they had just walked in. */
export function arrive(player: PlayerState, place: Place) {
    const { x, z, face } = place.arrive ?? place.spawn;
    Object.assign(player, {
        x,
        z,
        face,
        y: place.groundAt(x, z),
        air: 0,
        rise: 0,
        speed: 0,
        pace: 0,
        seat: undefined,
        tile: undefined,
    } satisfies Partial<PlayerState>);
}

/** How much of the way to cover in `dt`, whatever the frame rate. */
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** How high somebody is who sits on a seat of this height. */
export const seated = (ground: number, height: number) =>
    ground + height - HIP + 0.05;

/** How fast legs go for every metre: long steps when you run. */
export const cadence = (run: boolean) => (run ? 4.6 : 6.2);

export function stepPlayer(
    player: PlayerState,
    input: Input,
    yaw: number,
    elapsed: number,
    place: Place,
    /** How many times the usual speed: less in a puddle. */
    quick = 1,
): {
    stepped: boolean;
    landed: boolean;
    offer?: Offer;
    tile?: number;
    /** Where the door leads that you just opened. */
    door?: PlaceName;
} {
    // A slow frame or a hidden tab must not throw the player across the map.
    const dt = Math.min(elapsed, 0.05);
    const going = input.x !== 0 || input.z !== 0;

    let door: PlaceName | undefined;
    const { seat } = player;
    if (seat) {
        if (input.use || (going && seat.settled)) {
            player.x = seat.x;
            player.z = seat.z;
            player.seat = undefined;
        } else seat.settled ||= !going;
    } else if (input.use && player.air === 0) {
        const use = nearby(place, player.x, player.z);
        if (use?.kind === 'door') door = use.to;
        if (use?.kind === 'seat') {
            const { x, z, face, height } = use;
            const y = seated(place.groundAt(x, z), height);
            player.seat = { x: player.x, z: player.z, y, settled: !going };
            Object.assign(player, { x, z, face, speed: 0, pace: 0 });
        }
    }
    if (player.seat) {
        player.y += (player.seat.y - player.y) * ease(16, dt);
        return { stepped: false, landed: false, offer: 'stand' };
    }

    const topSpeed = (input.run ? RUN : WALK) * quick;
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
    player.stride += moved * cadence(input.run);
    const stepped =
        player.air === 0 &&
        moved > 0.001 &&
        Math.floor(player.stride / Math.PI) !== steps;
    player.pace = dt && Math.min(1, moved / dt / WALK);
    const near = nearby(place, player.x, player.z);
    let offer: Offer | undefined = near && 'sit';
    if (near?.kind === 'door') offer = near.to === 'cafe' ? 'enter' : 'leave';
    const before = player.tile;
    if (player.air === 0) player.tile = tileAt(place, player.x, player.z);
    const tile = player.tile === before ? undefined : player.tile;
    return { stepped, landed, offer, tile, door };
}
