/** Sheep that walk behind a handful of grass, one after the other, where you have walked. */
import { away, type Spot } from '../../../../street/logic/spot';
import { trot } from '../../place/move';
import type { Sheep } from '../../place/people';

export type One = Sheep & {
    id: number;
    state: 'loose' | 'follows' | 'out' | 'last';
    home: Spot;
    /** Seconds it does not look at grass: it has just lost you. */
    sulks: number;
};
/** Metres between two of them, and how near you come before one follows. */
const GAP = 0.72;
const CALL = 1.7;
/** So far behind its place in the line it gives up. */
const LOST = 3;
const QUICK = 3;

export function createHerd(homes: readonly Spot[]) {
    const list: One[] = homes.map((home, id) => ({
        ...home,
        id,
        home,
        face: id * 1.3,
        stride: id,
        pace: 0,
        state: id === homes.length - 1 ? 'last' : 'loose',
        sulks: 0,
    }));
    /** Who walks behind you, in their order. */
    let line: One[] = [];
    /** Where you were, the newest first. */
    let trail: Spot[] = [];

    /** The spot so many metres back on your way. */
    function behind(far: number): Spot | undefined {
        let left = far;
        for (let i = 1; i < trail.length; i++) {
            const step = away(trail[i - 1], trail[i]);
            if (step >= left) {
                const k = left / (step || 1);
                return {
                    x: trail[i - 1].x + (trail[i].x - trail[i - 1].x) * k,
                    z: trail[i - 1].z + (trail[i].z - trail[i - 1].z) * k,
                };
            }
            left -= step;
        }
    }
    return {
        list,
        get line() {
            return line;
        },
        /**
         * One moment. Tells who joined and how many got lost. `sure`: they smell the garden, and
         * nobody gets lost any more.
         */
        step(you: Spot, grass: boolean, dt: number, sure = false) {
            if (!trail[0] || away(trail[0], you) > 0.08) {
                trail = [{ x: you.x, z: you.z }, ...trail].slice(0, 260);
            }
            let joined = 0;
            if (!grass && line.length) {
                for (const one of line) one.state = 'loose';
                line = [];
            }
            line.forEach((one, i) => {
                const to =
                    behind((i + 1) * GAP + 0.25) ?? trail[trail.length - 1];
                if (away(one, to) > 0.1) trot(one, to, QUICK, dt);
                else one.pace *= 0.8;
                one.eats = false;
            });
            // The first one that is too far behind, and all after it
            const broken = line.findIndex((one, i) => {
                const to = behind((i + 1) * GAP + 0.25);
                return !sure && !!to && away(one, to) > LOST;
            });
            const lost = broken < 0 ? [] : line.slice(broken);
            for (const one of lost)
                Object.assign(one, {
                    state: 'loose',
                    sulks: 1.4,
                    home: { x: one.x, z: one.z },
                });
            if (lost.length) line = line.slice(0, broken);
            for (const one of list) {
                if (one.state !== 'loose') continue;
                one.sulks = Math.max(0, one.sulks - dt);
                const far = away(one, one.home) > 0.15;
                if (far) trot(one, one.home, 2.6, dt);
                else one.pace *= 0.85;
                one.eats = !far && one.id % 3 === 0;
                if (grass && !one.sulks && away(one, you) < CALL) {
                    one.state = 'follows';
                    // Right behind you: the others make room.
                    line = [one, ...line];
                    joined++;
                }
            }
            return { joined, lost: lost.length };
        },
        /** This one is in the garden now and looks for something to eat. */
        free(one: One, to: Spot) {
            one.state = 'out';
            one.home = to;
            line = line.filter((each) => each !== one);
        },
        graze(dt: number) {
            for (const one of list)
                if (one.state === 'out')
                    one.eats = trot(one, one.home, 1.9, dt) && one.id % 2 === 0;
        },
        /** A whistle: everybody who is still in the house runs back. */
        scatter(to: readonly Spot[]) {
            for (const one of list)
                if (one.state === 'follows' || one.state === 'loose')
                    Object.assign(one, {
                        state: 'loose',
                        sulks: 2.5,
                        home: to[one.id],
                    });
            line = [];
        },
    };
}
export type Herd = ReturnType<typeof createHerd>;
