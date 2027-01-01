/** The train of chapter 2: the same, with places to hide. */
import { drawn } from '../../../../street/data/parts';
import type { Spot } from '../../../../street/logic/spot';
import { PAINT as P, trainMap } from '../../place/carriages';
import { TABLES, type Car } from '../../place/map';
import { cart, kitchenware } from '../../place/things';

/** One in every carriage he checks. */
export const HIDES: Record<1 | 2 | 3 | 4, Spot> = {
    1: { x: 9.2, z: 1.5 },
    2: { x: 14.8, z: 1.5 },
    3: TABLES[2],
    4: { x: 38.5, z: 1.45 },
};
export const hideIn = (car: Car) => (car === 5 ? undefined : HIDES[car]);

export const map = trainMap({
    add: [
        cart(HIDES[2]),
        cart(HIDES[4]),
        // A curtain before the door, held by a low rail
        drawn(
            ({ inked, ticks }) => {
                for (const s of [-1, 1])
                    inked.cyl(0.035, 0.035, 1, P.gold, s * 0.5, 0, 0);
                inked.box(1.1, 0.05, 0.05, P.gold, 0, 0.98, 0);
                for (let i = 0; i < 7; i++)
                    inked.box(
                        0.15,
                        0.9,
                        0.06,
                        i % 2 ? P.seat : P.seatDark,
                        -0.42 + i * 0.14,
                        0.06,
                        i % 2 ? 0.02 : -0.02,
                    );
                ticks.box(1, 0.05, 0.08, P.gold, 0, 0.14, 0);
            },
            [HIDES[1].x, HIDES[1].z - 0.42],
        ),
        ...kitchenware(),
    ],
});
