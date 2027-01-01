/** The tape from 8:00 to 8:20: where everybody was, if their story is true. Time goes both ways. */
import type { Suspect } from '../../../data/types';
import { person, type Person } from '../../engine/person';
import type { Spot } from '../../logic/spot';

/** Minutes after eight. */
export const TAPE = { from: 0, to: 20 };
/** The camera at Bu's door works again. */
export const CAMERA_AT = 12;

/** Minutes a second: slowly at first, so you can stop at one minute, then quicker. */
const SPEED = { from: 1.6, to: 5.5, more: 3.2 };
/** Seconds to slide to the full minute after you let go. */
const SETTLE = 9;

export type Tape = {
    time: number;
    /** Seconds a key has been held, and its direction. */
    held: number;
    way: -1 | 0 | 1;
};
export const wound = (time = 0): Tape => ({ time, held: 0, way: 0 });
export const minuteOf = ({ time }: Tape) => Math.round(time);

/** One moment of holding a key, or none. */
export function wind(tape: Tape, way: Tape['way'], dt: number): Tape {
    if (!way) {
        const to = Math.round(tape.time);
        const time = tape.time + (to - tape.time) * Math.min(1, SETTLE * dt);
        return {
            time: Math.abs(to - time) < 0.01 ? to : time,
            held: 0,
            way: 0,
        };
    }
    const held = way === tape.way ? tape.held + dt : dt;
    const speed = Math.min(SPEED.to, SPEED.from + held * SPEED.more);
    const time = tape.time + way * speed * dt;
    return {
        time: Math.max(TAPE.from, Math.min(TAPE.to, time)),
        held,
        way,
    };
}

/** From `at` on they are on the way to the next one. */
type Step = Spot & { at: number; face?: number; rides?: boolean };
const SOUTH = 0;
const NORTH = Math.PI;

/** In front of the shadow of a door, far away from everything: his customer. */
export const CUSTOMER = { x: 17.2, z: -1.15 };
/** What they told Bu in chapter 2, minute by minute. */
export const STORIES: Record<Suspect, readonly Step[]> = {
    nam: [
        { at: 3, x: 34, z: 0.4, rides: true },
        { at: 4.7, x: 2.3, z: 0.2 },
        { at: 5, x: 0.5, z: -1.5, face: NORTH },
        { at: 6, x: 0.5, z: -1.5, face: NORTH },
        { at: 6.4, x: 2.3, z: 0.2, rides: true },
        { at: 13.6, x: 13.9, z: 0.4 },
        { at: 14.2, x: CUSTOMER.x, z: -0.35, face: NORTH },
        { at: 20, x: CUSTOMER.x, z: -0.35, face: NORTH },
    ],
    hoa: [
        { at: 0, x: 39.1, z: -1.75, face: SOUTH },
        { at: 3, x: 39.1, z: -1.75 },
        { at: 4, x: 37.9, z: -1.75, face: SOUTH },
        { at: 7, x: 37.9, z: -1.75 },
        { at: 8, x: 38.5, z: -1.75, face: SOUTH },
        { at: 14, x: 38.5, z: -1.75 },
        { at: 15, x: 39.1, z: -1.75, face: SOUTH },
        { at: 20, x: 39.1, z: -1.75, face: SOUTH },
    ],
    tu: [
        { at: 0, x: 61.2, z: -1.72, face: SOUTH },
        { at: 20, x: 61.2, z: -1.72, face: SOUTH },
    ],
};
/** How high above the road you sit on a scooter. */
const SEAT = 0.38;

export type Shadow = Person & { rides: boolean };
/** Somebody in their own story. Nothing while they are not on this street. */
export function inStory(who: Suspect, time: number): Shadow | undefined {
    const steps = STORIES[who];
    if (time < steps[0].at) return;
    let walked = 0;
    for (const [i, from] of steps.entries()) {
        const to = steps[i + 1] ?? from;
        const [dx, dz] = [to.x - from.x, to.z - from.z];
        const far = Math.hypot(dx, dz);
        if (time < to.at || to === from) {
            const k = to === from ? 0 : (time - from.at) / (to.at - from.at);
            const moves = far > 0.01;
            return {
                ...person({
                    x: from.x + dx * k,
                    z: from.z + dz * k,
                    face: moves ? Math.atan2(dx, dz) : (from.face ?? SOUTH),
                }),
                y: from.rides ? SEAT : 0,
                // Feet follow the way, so they walk backwards when the time does.
                stride: from.rides ? 0 : (walked + far * k) * 6.2,
                pace: moves && !from.rides ? 1 : 0,
                rides: !!from.rides,
            };
        }
        walked += far;
    }
}
/** The parcel lay at the door between these. */
export const parcelThere = (time: number) => time >= 5.5 && time < CAMERA_AT;
