/** Mr. Quang on his round: he looks, says where he goes, and goes there. */
import {
    person,
    stand,
    turnTo,
    walkTo,
    type Person,
} from '../../../../street/engine/person';
import { carOf, LONG, type Car } from '../../place/map';
import { rounds } from '../data/talk';

/** In metres a second. */
const WALK = 1.7;
/** Seconds he looks around in a carriage. */
const LOOKS = 8;
/** Seconds between what he says and his first step. */
const SAYS = 2.6;
const EAST = Math.PI / 2;
const postOf = (car: Car) => ({ x: (car - 0.5) * LONG, z: 0 });

type Round = (typeof rounds)[number];

export function createPatrol(say: (round: Round) => void, arrive: () => void) {
    const quang: Person = person({ x: 7, z: 0, face: EAST });
    /** The round he is about to begin, or is on. */
    let next = 0;
    let phase: 'looks' | 'says' | 'walks' = 'looks';
    let left = 0;
    const begin = (to: typeof phase, seconds: number) =>
        ([phase, left] = [to, seconds]);
    return {
        quang,
        get phase() {
            return phase;
        },
        /** Where he goes, once he has said so. */
        get to(): Car | undefined {
            return phase === 'looks' ? undefined : rounds[next].to;
        },
        /** In the first carriage again, and about to leave it. */
        home(seconds = 1.5) {
            Object.assign(quang, person({ ...postOf(1), face: EAST }));
            next = 0;
            begin('looks', seconds);
        },
        /** He lets you go, and looks around again where he is. */
        resume() {
            const car = carOf(quang.x);
            const at = rounds.findIndex(({ to }) => to === car);
            next = (at + 1) % rounds.length;
            begin('looks', 3);
        },
        step(time: number, talks: boolean) {
            left -= time;
            if (phase === 'walks') {
                if (!walkTo(quang, postOf(rounds[next].to), WALK, time)) return;
                next = (next + 1) % rounds.length;
                begin('looks', LOOKS);
                arrive();
                return;
            }
            stand(quang, time);
            if (phase === 'looks') {
                // First on, then to your side, then back
                const part = left / LOOKS;
                turnTo(
                    quang,
                    part > 0.6 ? EAST : part > 0.35 ? 0.1 : -EAST,
                    5,
                    time,
                );
                if (left > 0) return;
                begin('says', SAYS);
                say(rounds[next]);
                return;
            }
            const to = postOf(rounds[next].to);
            turnTo(quang, to.x > quang.x ? EAST : -EAST, 5, time);
            if (left <= 0 && !talks) begin('walks', 0);
            // A voice that never ends must not hold him up.
            if (left < -5) begin('walks', 0);
        },
    };
}
