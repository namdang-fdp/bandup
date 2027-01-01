/** Things that go from one hand to the next. */
import type { Point } from '../../../street/chapter';
import type { Folk } from './folk';

export type Spin = Point & { face?: number; tilt?: number; size?: number };
/** In front of somebody, at their hands. */
export const handsOf = (
    { x, y, z, face }: Pick<Folk, 'x' | 'y' | 'z' | 'face'>,
    far = 0.36,
    high = 0.62,
): Spin => ({
    x: x + Math.sin(face) * far,
    y: y + high,
    z: z + Math.cos(face) * far,
    face,
});

type Flight<Id> = {
    id: Id;
    from: () => Spin;
    to: () => Spin;
    t: number;
    long: number;
    high: number;
    spin: number;
    then?: () => void;
};
export function createFlights<Id extends string>() {
    const list: Flight<Id>[] = [];
    return {
        send(
            id: Id,
            from: () => Spin,
            to: () => Spin,
            {
                long = 0.9,
                high = 0.9,
                spin = 0,
                then,
            }: {
                long?: number;
                high?: number;
                spin?: number;
                then?: () => void;
            } = {},
        ) {
            list.push({ id, from, to, t: 0, long, high, spin, then });
        },
        get busy() {
            return list.length > 0;
        },
        step(dt: number) {
            for (const each of [...list]) {
                each.t += dt / each.long;
                if (each.t < 1) continue;
                list.splice(list.indexOf(each), 1);
                each.then?.();
            }
        },
        /** Where it is in the air, or nothing. */
        of(id: Id): Spin | undefined {
            const own = list.find((each) => each.id === id);
            if (!own) return undefined;
            const [a, b, t] = [own.from(), own.to(), own.t];
            return {
                x: a.x + (b.x - a.x) * t,
                y: a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * own.high,
                z: a.z + (b.z - a.z) * t,
                face: (a.face ?? 0) + own.spin * t * Math.PI * 2,
            };
        },
    };
}
