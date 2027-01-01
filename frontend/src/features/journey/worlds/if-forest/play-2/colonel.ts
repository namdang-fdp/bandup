/** Colonel on his round: he marches, he listens, he looks around. And he does like his food. */
import { person, stand, turnTo, walkTo } from '../../../street/engine/person';
import { angle, away, type Spot } from '../../../street/logic/spot';
import { BUCKET } from '../place/spots';

/** Around the pond. */
export const ROUND: readonly Spot[] = [
    { x: 15, z: -32.4 },
    { x: 15, z: -42.3 },
    { x: 32.8, z: -42.3 },
    { x: 32.8, z: -32.4 },
];
/** `march`: his back is turned. `warn`: he is about to look. */
export type Phase = 'march' | 'warn' | 'looks' | 'food' | 'waits' | 'line';
const SPEED = 1.25;
const WARN = 1;
const LOOKS = 2;
const EATS = 6;
/** In line he goes for so long, and stands for so long. */
const GOES = 4.2;
const STANDS = 1.9;
/** How far behind him your place is. */
const BEHIND = 1.15;

export function createColonel(at: Spot, random: () => number) {
    const body = person({ ...at, face: 0 });
    let next = 0;
    let phase: Phase = 'march';
    let left = 6;
    let goes = true;
    let walked = 0;
    const trail: Spot[] = [];
    function march(speed: number, dt: number) {
        if (walkTo(body, ROUND[next], speed, dt))
            next = (next + 1) % ROUND.length;
        trail.unshift({ x: body.x, z: body.z });
        trail.length = Math.min(trail.length, 400);
    }
    const colonel = {
        body,
        get phase() {
            return phase;
        },
        /** In line: he goes, or he has stopped. */
        get goes() {
            return goes;
        },
        /** Seconds since he stopped or went on. */
        get since() {
            return walked;
        },
        /** Where you have to walk in line. */
        get slot(): Spot {
            let far = 0;
            for (let i = 1; i < trail.length; i++) {
                far += away(trail[i - 1], trail[i]);
                if (far >= BEHIND) return trail[i];
            }
            return {
                x: body.x - Math.sin(body.face) * BEHIND,
                z: body.z - Math.cos(body.face) * BEHIND,
            };
        },
        /** Something rattles in the bucket. */
        feed() {
            phase = 'food';
            left = EATS;
        },
        /** Stands and waits for somebody to fall in. */
        halt() {
            phase = 'waits';
            trail.length = 0;
        },
        fallIn() {
            phase = 'line';
            goes = true;
            left = GOES;
            walked = 0;
        },
        calm() {
            phase = 'march';
            left = 5;
        },
        /** Returns what has just begun. */
        step(dt: number, you: Spot, patient = 0): Phase | undefined {
            left -= dt;
            walked += dt;
            switch (phase) {
                case 'march':
                    march(SPEED, dt);
                    if (left > 0) return;
                    phase = 'warn';
                    left = WARN;
                    return phase;
                case 'warn':
                    stand(body, dt);
                    if (left > 0) return;
                    phase = 'looks';
                    left = LOOKS;
                    return phase;
                case 'looks':
                    stand(body, dt);
                    turnTo(body, angle(body, you), 9, dt);
                    if (left > 0) return;
                    phase = 'march';
                    left = 4 + random() * 2 + patient;
                    return phase;
                case 'food': {
                    const bowl = { x: BUCKET.x - 0.8, z: BUCKET.z - 0.2 };
                    // He has to get there first.
                    if (!walkTo(body, bowl, 3.4, dt)) left = EATS;
                    else {
                        stand(body, dt);
                        turnTo(body, angle(body, BUCKET), 9, dt);
                    }
                    if (left > 0) return;
                    next = ROUND.length - 1;
                    phase = 'march';
                    left = 5;
                    return phase;
                }
                case 'waits':
                    stand(body, dt);
                    return;
                case 'line':
                    if (goes) march(1.05, dt);
                    else stand(body, dt);
                    if (left > 0) return;
                    goes = !goes;
                    walked = 0;
                    left = goes ? GOES : STANDS;
            }
        },
    };
    return colonel;
}
