/** Last night, for a minute: a lantern, a bucket, a fire, and a wind that takes the water back. */
import { within, type Spot } from '../../../street/logic/spot';
import { ASHES, HOOK, LEE, WATERSIDE } from '../place/spots';
import { MINUTE } from './game';

/** Seconds between two gusts, how long you hear one coming, and how long it blows. */
const CALM = 6.5;
const WARN = 3;
const BLOWS = 1.5;
export type Wind = 'calm' | 'warn' | 'blows';

export const PLACES = {
    hook: { x: HOOK.x - 0.5, z: HOOK.z },
    water: WATERSIDE,
    fire: { x: ASHES.x - 0.2, z: ASHES.z + 1.15 },
};
export type NightPlace = keyof typeof PLACES;

export function createNight(
    minute: number = MINUTE,
    /** What the wind does to you. */
    hear: (what: 'warn' | 'spilled' | 'dry' | 'late') => void,
) {
    let left = minute;
    let hung = false;
    let full = false;
    let wind: Wind = 'calm';
    let next = CALM + 1;
    let blown = false;
    return {
        get left() {
            return left;
        },
        get hung() {
            return hung;
        },
        /** There is water in the bucket. */
        get full() {
            return full;
        },
        get wind() {
            return wind;
        },
        /** Where you have to go now. */
        get next(): NightPlace {
            return !hung ? 'hook' : full ? 'fire' : 'water';
        },
        hang() {
            hung = true;
        },
        scoop() {
            full = true;
        },
        pour() {
            full = false;
        },
        /** `counts` is false for who plays without a limit, and while somebody speaks. */
        step(dt: number, you: Spot, counts: boolean) {
            if (counts) left -= dt;
            if (left <= 0) return hear('late');
            next -= dt;
            if (wind === 'blows' && full && !blown) {
                blown = true;
                if (within(LEE, you)) hear('dry');
                else {
                    full = false;
                    hear('spilled');
                }
            }
            if (next > 0) return;
            if (wind === 'calm') {
                wind = 'warn';
                next = WARN;
                hear('warn');
            } else if (wind === 'warn') {
                wind = 'blows';
                next = BLOWS;
                blown = false;
            } else {
                wind = 'calm';
                next = CALM;
            }
        },
    };
}
export type Night = ReturnType<typeof createNight>;
