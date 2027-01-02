/** Inside the bakery, for one talk. It lies far from the town, where nobody walks. */
import type { Placed } from '@/features/town/kit';
import { C } from '@/features/town/kit/draw';
import { drawn, ground, wallX, wallZ } from '../../../street/data/parts';
import type { Spot } from '../../../street/logic/spot';
import { BREAD, CREAM, INK } from './pieces';

export const ROOM: Spot = { x: 26, z: 90 };
/** At the table: who asks, who answers, and who listens. */
export const SEATS = {
    ba: { x: ROOM.x + 1.25, z: ROOM.z - 0.1, face: -1.1 },
    thu: { x: ROOM.x - 1.25, z: ROOM.z - 0.1, face: 1.1 },
    bu: { x: ROOM.x - 2.6, z: ROOM.z + 0.6, face: 1.5 },
};
const { x, z } = ROOM;

export const bakeryRoom: readonly Placed[] = [
    ground(x - 5, x + 5, z - 3, z + 4, { color: '#d9a88a' }),
    drawn(({ ticks }) => {
        for (let i = -4; i < 5; i++)
            ticks.box(0.02, 0.004, 7, '#b98468', x + i, 0.004, z + 0.5);
    }),
    wallX(x - 5, x + 5, z - 3, 4.4, C.butter),
    wallZ(x - 5, z - 3, z + 4, 4.4, C.butter),
    wallZ(x + 5, z - 3, z + 4, 4.4, C.butter),
    drawn(
        ({ inked, glow, random }) => {
            // Three shelves full of bread
            for (const y of [1.15, 1.85, 2.55]) {
                inked.box(5.4, 0.07, 0.5, C.wood, -1.7, y, -2.65);
                for (let i = 0; i < 9; i++)
                    inked.cyl(
                        0.13,
                        0.13,
                        0.42,
                        i % 4 === 3 ? '#c77f3d' : BREAD,
                        -4.1 + i * 0.6,
                        y - 0.02,
                        -2.6,
                        {
                            rot: [Math.PI / 2 - 0.3, random(-0.3, 0.3), 0],
                            sides: 9,
                        },
                    );
            }
            inked.box(5.4, 0.95, 0.7, '#b5657c', -1.7, 0, -2.5);
            inked.box(5.6, 0.07, 0.8, C.wood, -1.7, 0.95, -2.5);
            // The oven
            inked.box(2.2, 2.3, 0.9, C.clay, 3.2, 0, -2.5);
            inked.box(0.7, 2.2, 0.6, C.clay, 3.2, 2.3, -2.6);
            glow.box(1.2, 0.6, 0.05, '#ff9a4a', 3.2, 0.85, -2.03);
            inked.box(1.4, 0.1, 0.16, INK, 3.2, 1.5, -2);
            // The table, with one cup for each
            inked.cyl(0.75, 0.75, 0.07, CREAM, 0, 0.72, 0.25, { sides: 22 });
            inked.cyl(0.08, 0.3, 0.72, C.wood, 0, 0, 0.25);
            for (const side of [-1, 1])
                inked.cyl(0.07, 0.055, 0.14, C.teal, side * 0.35, 0.79, 0.3);
            inked.box(0.4, 0.02, 0.3, '#fff6d8', 0, 0.8, 0.1);
            // A lamp over it
            inked.cyl(0.14, 0.42, 0.3, C.teal, 0, 3, -0.4);
            inked.cyl(0.015, 0.015, 1, INK, 0, 3.3, -0.4);
            glow.blob(0.13, '#fff2b0', 0, 2.98, -0.4);
        },
        [x, z],
        4,
    ),
];
