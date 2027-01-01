/** The people of the market as they move: each has a place to go to, and looks at Bu there. */
import type { Box } from '@/features/town/engine/walk';
import {
    lookAt,
    person,
    turnTo,
    walkTo,
    type Person,
} from '../../../street/engine/person';
import { away, type Spot } from '../../../street/logic/spot';
import type { Folk, Moods } from './folk';

export type Stand = Spot & { face?: number; y?: number };
type One = {
    body: Person;
    to: Spot;
    speed: number;
    /** Looks that way, whatever Bu does. */
    face?: number;
    here: boolean;
};

export function createCrowd(start: Partial<Record<Folk, Stand>>) {
    const all = new Map<Folk, One>();
    const moods: { [W in Folk]: Moods[W] } = {
        phuc: 'confused',
        nga: 'busy',
        na: 'smirk',
        long: 'calm',
    };
    const put = (who: Folk, { face, y = 0, ...at }: Stand) =>
        void all.set(who, {
            body: { ...person({ ...at, face: face ?? 0 }), y },
            to: at,
            speed: 2.4,
            face,
            here: true,
        });
    for (const [who, at] of Object.entries(start)) put(who as Folk, at);
    return {
        moods,
        /** They stand there at once. */
        put,
        /** They walk there. */
        send(who: Folk, to: Stand, speed = 2.4) {
            const one = all.get(who);
            if (!one) return put(who, to);
            one.to = to;
            one.speed = speed;
            one.face = to.face;
            one.here = true;
        },
        /** They stay where somebody has just put their body. */
        keep(who: Folk) {
            const one = all.get(who);
            if (!one) return;
            one.to = { x: one.body.x, z: one.body.z };
            one.face = one.body.face;
        },
        leave(who: Folk) {
            all.delete(who);
        },
        at: (who: Folk) => all.get(who)?.body,
        /** Nobody walks any more. */
        there: (who: Folk) => {
            const one = all.get(who);
            return !one || away(one.body, one.to) < 0.1;
        },
        step(you: Spot, dt: number) {
            for (const one of all.values()) {
                const { body, to, speed, face } = one;
                if (away(body, to) > 0.05) walkTo(body, to, speed, dt);
                else if (face === undefined) lookAt(body, you, dt);
                else {
                    turnTo(body, face, 6, dt);
                    body.pace *= 0.8;
                }
            }
        },
        /** You walk around them, unless they come running. */
        solids: (you: Spot): Box[] =>
            [...all.entries()]
                .filter(
                    ([who, { body }]) =>
                        who !== 'na' &&
                        body.pace < 0.2 &&
                        away(body, you) > 0.35,
                )
                .map(
                    ([
                        ,
                        {
                            body: { x, z },
                        },
                    ]) => [x - 0.2, x + 0.2, z - 0.15, z + 0.15, 1.5],
                ),
    };
}
export type Crowd = ReturnType<typeof createCrowd>;
