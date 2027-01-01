/** Somebody who walks: to a spot, or away from you. */
import { ease } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import { angle, away, wrap, type Spot } from '../logic/spot';
import { VIEW } from './view';

export type Person = Spot & {
    face: number;
    y: number;
    /** Above the ground, and how quickly that grows. */
    air: number;
    rise: number;
    /** Radians of the legs, and how much they move, from 0 to 1. */
    stride: number;
    pace: number;
    run: boolean;
};
export const person = (at: Spot & { face: number }): Person => ({
    ...at,
    y: 0,
    air: 0,
    rise: 0,
    stride: 0,
    pace: 0,
    run: false,
});

/** Moves somebody towards a spot, in metres a second. True when they are there. */
export function walkTo(who: Person, to: Spot, speed: number, dt: number) {
    const far = away(who, to);
    const reach = Math.min(far, speed * dt);
    const turn = wrap(angle(who, to) - who.face);
    if (far > 0.02) {
        who.face += turn * ease(12, dt);
        who.x += ((to.x - who.x) / far) * reach;
        who.z += ((to.z - who.z) / far) * reach;
    }
    who.stride += reach * (speed > 3 ? 3.4 : 6.2);
    who.pace += (Number(far > 0.05) - who.pace) * ease(12, dt);
    who.run = speed > 3;
    return far <= reach + 0.02;
}
export function stand(who: Person, dt: number) {
    who.pace += -who.pace * ease(12, dt);
}
export function turnTo(who: Person, face: number, quick: number, dt: number) {
    who.face += wrap(face - who.face) * ease(quick, dt);
}
/** Like an actor: towards you, but never with their back to the camera. */
export function lookAt(who: Person, you: Spot, dt: number, most = 1.15) {
    const side = wrap(angle(who, you) - VIEW.yaw);
    turnTo(who, VIEW.yaw + Math.max(-most, Math.min(most, side)), 9, dt);
    stand(who, dt);
}

/** Where a runner waits for you, and the way there. */
export type Rest = {
    way: readonly Spot[];
    /** How near you come before they run on. */
    near: number;
};
/** `rest` is the one they are on the way to or wait at, `point` the next one on that way. */
export type Runner = Person & { rest: number; point: number; waits: boolean };

/**
 * Runs from rest to rest and jumps over crates. Only leaves one when you come near and `found` says
 * that you know the way. True when they have just left.
 */
export function runAway(
    who: Runner,
    you: Spot,
    dt: number,
    {
        rests,
        speed,
        crates,
        found,
    }: {
        rests: readonly Rest[];
        speed: number;
        crates: readonly Box[];
        found: boolean;
    },
): boolean {
    const { way, near } = rests[who.rest];
    if (who.waits) {
        lookAt(who, you, dt);
        const last = who.rest === rests.length - 1;
        if (last || !found || away(who, you) >= near) return false;
        who.waits = false;
        who.rest++;
        who.point = 0;
        return true;
    }
    if (walkTo(who, way[who.point], speed, dt)) who.point++;
    const jumps = ([x0, x1, z0, z1]: Box) =>
        who.x > x0 - 1 && who.x < x1 + 0.5 && who.z > z0 - 1 && who.z < z1 + 1;
    if (who.air === 0 && crates.some(jumps)) who.rise = 3.4;
    who.rise -= 9.8 * dt;
    who.air = Math.max(0, who.air + who.rise * dt);
    if (who.air === 0) who.rise = 0;
    if (who.point >= way.length) who.waits = true;
    return false;
}
