/** How people of the island go, besides the ways of the street: backwards, and along a list of spots. */
import { ease } from '@/features/town/engine/player';
import { walkTo, type Person } from '../../../street/engine/person';
import { angle, away, wrap, type Spot } from '../../../street/logic/spot';
import type { Sheep } from './people';
import { BRIDGE } from './spots';

/** Goes there with the back first. True when they are there. */
export function backTo(who: Person, to: Spot, speed: number, dt: number) {
    const far = away(who, to);
    const reach = Math.min(far, speed * dt);
    if (far > 0.02) {
        who.face += wrap(angle(to, who) - who.face) * ease(10, dt);
        who.x += ((to.x - who.x) / far) * reach;
        who.z += ((to.z - who.z) / far) * reach;
    }
    who.stride -= reach * 6.2;
    who.pace += (Number(far > 0.05) - who.pace) * ease(12, dt);
    who.run = false;
    return far <= reach + 0.02;
}

/** Somebody who walks up and down between two spots, all day. */
export type Stroller = {
    who: Person;
    way: readonly Spot[];
    next: number;
    wait: number;
};
export function stroll(one: Stroller, back: boolean, dt: number, speed = 1.1) {
    if (one.wait > 0) {
        one.wait -= dt;
        one.who.pace *= 1 - ease(12, dt);
        return;
    }
    const go = back ? backTo : walkTo;
    if (!go(one.who, one.way[one.next], speed, dt)) return;
    one.next = (one.next + 1) % one.way.length;
    one.wait = 1.2;
}

/** The next spot on the way there: nobody walks over the water next to the bridge. */
export function dry(from: Spot, to: Spot): Spot {
    const [x0, x1] = [BRIDGE[0] - 0.6, BRIDGE[1] + 0.6];
    if (from.x < x1 - 0.1 && to.x > x1)
        return from.x < x0 - 0.1 ? { x: x0, z: 0.8 } : { x: x1, z: 0.8 };
    if (from.x > x0 + 0.1 && to.x < x0)
        return from.x > x1 + 0.1 ? { x: x1, z: 0.8 } : { x: x0, z: 0.8 };
    return to;
}

/** A sheep trots there. True when it is there. */
export function trot(sheep: Sheep, to: Spot, speed: number, dt: number) {
    const far = away(sheep, to);
    const reach = Math.min(far, speed * dt);
    if (far > 0.02) {
        sheep.face += wrap(angle(sheep, to) - sheep.face) * ease(8, dt);
        sheep.x += ((to.x - sheep.x) / far) * reach;
        sheep.z += ((to.z - sheep.z) / far) * reach;
    }
    sheep.stride += reach * 9;
    sheep.pace += (Number(far > 0.06) - sheep.pace) * ease(10, dt);
    return far <= reach + 0.02;
}
