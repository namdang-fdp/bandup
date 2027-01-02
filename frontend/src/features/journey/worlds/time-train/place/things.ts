/** What stands on the train in some chapters only. */
import { C } from '@/features/town/engine/palette';
import { drawn, own } from '../../../street/data/parts';
import type { Spot } from '../../../street/logic/spot';
import { PAINT as P } from './carriages';
import { CUPS, SPOON } from './map';

/** For food, with a cloth around it. There is room for a rabbit. */
export const cart = ({ x, z }: Spot) =>
    own([x, z], {
        draw({ inked, ticks }) {
            inked.box(0.94, 0.56, 0.07, C.cream, 0, 0.1, 0.3);
            inked.box(0.94, 0.56, 0.07, C.cream, 0, 0.1, -0.3);
            for (const s of [-1, 1]) {
                inked.box(0.07, 0.56, 0.6, C.cream, s * 0.45, 0.1, 0);
                inked.box(0.05, 0.05, 0.66, P.gold, s * 0.47, 0.66, 0);
                for (const d of [-0.26, 0.26])
                    inked.cyl(0.08, 0.08, 0.05, P.iron, s * 0.38, 0, d, {
                        rot: [Math.PI / 2, 0, 0],
                        sides: 10,
                    });
            }
            inked.box(1, 0.05, 0.05, P.gold, 0, 0.66, 0.31);
            inked.box(1, 0.05, 0.05, P.gold, 0, 0.66, -0.31);
            for (let i = 0; i < 5; i++)
                ticks.box(
                    0.09,
                    0.5,
                    0.01,
                    i % 2 ? C.cream : '#e98a9c',
                    -0.36 + i * 0.18,
                    0.13,
                    0.34,
                );
        },
        boxes: [[-0.5, 0.5, -0.34, 0.34, 0.7]],
    });

/** On the worktop: an empty shelf, and a spoon nobody has washed. */
export const kitchenware = () => [
    // The shelf of the cups is empty, and the big spoon is still dirty
    drawn(
        ({ inked }) => {
            inked.box(0.8, 0.05, 0.34, P.wood, 0, CUPS.y, 0);
            for (const s of [-1, 1])
                inked.box(0.05, 0.42, 0.34, P.wood, s * 0.4, CUPS.y, 0);
            inked.box(0.8, 0.05, 0.34, P.wood, 0, CUPS.y + 0.4, 0);
            for (let i = 0; i < 4; i++)
                inked.cyl(
                    0.055,
                    0.055,
                    0.012,
                    P.woodDark,
                    -0.27 + i * 0.18,
                    CUPS.y + 0.05,
                    0.03,
                );
        },
        [CUPS.x, CUPS.z],
    ),
    drawn(
        ({ inked }) => {
            inked.cyl(0.24, 0.17, 0.12, '#8fb0d8', 0, SPOON.y, 0);
            inked.cyl(0.028, 0.028, 0.75, P.steel, 0.12, SPOON.y + 0.06, 0, {
                rot: [0, 0, -0.75],
            });
            inked.blob(0.11, '#e8903c', -0.03, SPOON.y + 0.17, 0, {
                scale: [1, 0.6, 0.9],
            });
        },
        [SPOON.x, SPOON.z],
    ),
];
