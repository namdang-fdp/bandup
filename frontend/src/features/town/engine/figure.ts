import type { Point } from './neighbours';
import { cadence, ease, seated } from './player';
import type { Place } from './walk';
import type { Spot } from '../live/crowd';

/** Metres a second: between walking and running. */
const HURRY = 2.6;

/** What the body of somebody else does, worked out from where they are. */
export function createFigure() {
    let last: Spot | undefined;
    let stride = 0;
    let y = 0;
    return {
        /** `x` and `z` are those of the spot. `swing` is how far the limbs are out. */
        step(spot: Spot, place: Place, dt: number) {
            const { x, z, seat } = spot;
            const same = last?.place === spot.place;
            const moved = same ? Math.hypot(x - last!.x, z - last!.z) : 0;
            last = spot;
            const run = dt > 0 && moved / dt > HURRY;
            stride += moved * cadence(run);
            const ground = place.groundAt(x, z);
            const chair = seat && nearestSeat(place, spot);
            const want = chair ? seated(ground, chair.height) : ground;
            y = same ? y + (want - y) * ease(16, dt) : want;
            return {
                y,
                stride,
                swing: Math.sin(stride) * spot.pace * (run ? 0.95 : 0.62),
                lean: spot.pace * (run ? 0.16 : 0.05),
            };
        },
    };
}

function nearestSeat({ uses }: Place, { x, z }: Point) {
    const away = (use: Point) => Math.hypot(use.x - x, use.z - z);
    return uses
        .filter((use) => use.kind === 'seat')
        .filter((use) => away(use) < 0.3)
        .sort((a, b) => away(a) - away(b))[0];
}

/** Turns of the legs, then of the arms: sitting, in the air, or walking. */
export const limbs = (
    { seat, air }: { seat?: unknown; air: number },
    swing: number,
) =>
    seat
        ? [-1.35, -1.35, -0.75, -0.75]
        : air
          ? [0.5, -0.4, -1.2, -1.2]
          : [swing, -swing, -swing * 0.9, swing * 0.9];
