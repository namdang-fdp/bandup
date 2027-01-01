/** Bao's part of the race: up the wall, a chat, and over the blocks. Your keys move him. */
import {
    lookAt,
    person,
    stand,
    turnTo,
    walkTo,
    type Person,
} from '../../../../street/engine/person';
import { away, type Spot } from '../../../../street/logic/spot';
import { BLOCKS, CHAT, SECOND, TAGGED, WALL } from '../data/map';
import { height, holds } from '../logic/blocks';

/** Metres for each press, and how quickly he slips down without one. */
const GRIP = 0.34;
const SLIPS = 0.28;
const HOP = 0.42;

export type Phase =
    | 'waits'
    | 'climbs'
    | 'down'
    | 'runs'
    | 'chats'
    | 'hops'
    | 'wet'
    | 'home'
    | 'there';
export function createRelay(
    bao: Person,
    tell: (what: 'grip' | 'top' | 'chat' | 'hop' | 'splash' | 'there') => void,
) {
    let phase: Phase = 'waits';
    let clock = 0;
    let pressed = false;
    /** The block he stands on. */
    let on = -1;
    let flight:
        | { from: Spot & { y: number }; to: Spot; time: number; good: boolean }
        | undefined;
    let wet = 0;
    const top = WALL[4];
    const spotOf = (i: number): Spot => (i < 0 ? CHAT : BLOCKS[i]);

    return {
        get phase() {
            return phase;
        },
        get clock() {
            return clock;
        },
        get on() {
            return on;
        },
        /** How far up the wall, from 0 to 1. */
        get climbed() {
            return bao.y / top;
        },
        begin() {
            Object.assign(
                bao,
                person({ x: TAGGED.x, z: WALL[2] - 0.35, face: 0 }),
            );
            phase = 'climbs';
        },
        /** He talks no more and runs. */
        go() {
            phase = 'hops';
            on = -1;
        },
        step(jump: boolean, dt: number) {
            clock += dt;
            const press = jump && !pressed;
            pressed = jump;
            if (phase === 'climbs') {
                bao.stride += press ? 0.9 : 0;
                bao.pace = 1;
                bao.y = Math.max(0, bao.y - SLIPS * dt + (press ? GRIP : 0));
                if (press) tell('grip');
                if (bao.y < top) return;
                phase = 'down';
                bao.y = top;
                tell('top');
            } else if (phase === 'down') {
                // Over the top, and down on the other side
                bao.z = Math.min(WALL[3] + 0.7, bao.z + 2.6 * dt);
                if (bao.z > WALL[3] + 0.1)
                    bao.y = Math.max(0, bao.y - 4.6 * dt);
                if (bao.z >= WALL[3] + 0.7 && bao.y === 0) phase = 'runs';
            } else if (phase === 'runs') {
                const to = bao.z < 16 ? { x: bao.x, z: 16.5 } : CHAT;
                if (walkTo(bao, to, 4.2, dt) && to === CHAT) {
                    phase = 'chats';
                    tell('chat');
                }
            } else if (phase === 'chats') {
                lookAt(bao, { x: CHAT.x + 0.4, z: CHAT.z + 1.5 }, dt);
            } else if (phase === 'hops') {
                if (flight) {
                    flight.time += dt;
                    const k = Math.min(1, flight.time / HOP);
                    const { from, to, good } = flight;
                    bao.x = from.x + (to.x - from.x) * k;
                    bao.z = from.z + (to.z - from.z) * k;
                    bao.y = from.y * (1 - k) + Math.sin(k * Math.PI) * 0.7;
                    if (k < 1) return;
                    flight = undefined;
                    if (!good) {
                        phase = 'wet';
                        wet = 0.9;
                        tell('splash');
                    } else if (++on >= BLOCKS.length) phase = 'home';
                    return;
                }
                turnTo(bao, -Math.PI / 2, 9, dt);
                stand(bao, dt);
                bao.y = on < 0 ? 0 : 0.1 + height(clock, on) * 0.34;
                if (!press) return;
                const last = on === BLOCKS.length - 1;
                const good = last || holds(clock, on + 1);
                flight = {
                    from: { x: bao.x, z: bao.z, y: bao.y },
                    to: last
                        ? { x: BLOCKS[on].x - 1.15, z: BLOCKS[on].z }
                        : BLOCKS[on + 1],
                    time: 0,
                    good,
                };
                tell('hop');
            } else if (phase === 'wet') {
                wet -= dt;
                bao.y = -0.25;
                if (wet > 0) return;
                const back = spotOf(on);
                Object.assign(bao, { x: back.x, z: back.z, y: 0 });
                phase = 'hops';
            } else if (phase === 'home') {
                bao.y = 0;
                if (away(bao, SECOND) < 0.9 || walkTo(bao, SECOND, 4.2, dt)) {
                    phase = 'there';
                    tell('there');
                }
            }
        },
    };
}
