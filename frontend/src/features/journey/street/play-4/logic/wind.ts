/** The bill of the noodle stall in the wind: it lets you come near, and is gone. */
import { away, type Spot } from '../../logic/spot';

type Air = Spot & { y: number };
/** From the line at the stall to where it gets caught on a lantern, too high for paws. */
export const PERCHES: readonly Air[] = [
    { x: 29.3, z: -1.7, y: 1.55 },
    { x: 34.6, z: 1.2, y: 0.08 },
    { x: 29.6, z: 1.7, y: 0.08 },
    { x: 23.4, z: -0.6, y: 0.08 },
    { x: 20.5, z: 1.55, y: 1.35 },
];
const LAST = PERCHES.length - 1;
/** Seconds it flies, and how near you come before it does. */
const FLIGHT = 1.15;
const SHY = 1.5;
/** How near you must be to catch it, and how high off the ground. */
const CATCH = { near: 0.85, air: 0.2 };

export type Bill = {
    /** The perch it is on or flies to. */
    n: number;
    /** Seconds left in the air. */
    left: number;
    at: Air;
};
export const hung = (): Bill => ({ n: 0, left: 0, at: PERCHES[0] });
/** The wind takes it. */
export const blow = ({ n, at }: Bill): Bill => ({
    n: Math.min(LAST, n + 1),
    left: FLIGHT,
    at,
});
export const isHigh = ({ n, left }: Bill) => n === LAST && left === 0;

/** One moment of it. Jump where it is, and you have it, in the air or on the lantern. */
export function drift(
    bill: Bill,
    you: Spot & { air: number },
    dt: number,
): { bill: Bill; result?: 'caught' | 'blown' | 'landed' } {
    const { n, left, at } = bill;
    if (n === 0) return { bill };
    const reach = away(you, at) < CATCH.near;
    if (reach && you.air > CATCH.air && at.y > 0.3)
        return { bill, result: 'caught' };
    if (left > 0) {
        const next = Math.max(0, left - dt);
        const k = 1 - next / FLIGHT;
        const [from, to] = [PERCHES[n - 1], PERCHES[n]];
        return {
            bill: {
                n,
                left: next,
                at: {
                    x: from.x + (to.x - from.x) * k,
                    z: from.z + (to.z - from.z) * k + Math.sin(k * 9) * 0.25,
                    y:
                        from.y +
                        (to.y - from.y) * k +
                        Math.sin(k * Math.PI) * 1.1,
                },
            },
            result: next ? undefined : 'landed',
        };
    }
    if (n < LAST && away(you, at) < SHY)
        return { bill: blow(bill), result: 'blown' };
    return { bill: { ...bill, at: PERCHES[n] } };
}
