/** What goes by outside: one piece of land, again and again. */
import { ConeGeometry } from 'three';
import { C } from '@/features/town/engine/palette';
import { make } from '../../../../street/engine/models';

export const TILE = 24;
/** How far the ground lies below the floor of the train. */
export const LOW = -1.06;
/** Metres a second. */
export const PACE = 9;

export const buildLand = () =>
    make((b) => {
        b.box(TILE, 0.1, 50, '#8fc07a', 0, LOW - 0.1, 0);
        b.box(TILE, 0.06, 5, '#c9a98a', 0, LOW, 0);
        for (let x = -TILE / 2 + 0.6; x < TILE / 2; x += 1.2)
            b.box(0.4, 0.06, 4.2, '#7a5248', x, LOW + 0.05, 0);
        for (const z of [-1.5, 1.5, 1.9])
            b.box(TILE, 0.09, 0.09, '#8b8698', 0, LOW + 0.11, z);
        // Fields further away, and flowers you can look down on
        b.box(TILE, 0.04, 7, '#f0cf6a', 0, LOW, -15);
        b.box(TILE, 0.04, 5, '#a9d08a', 0, LOW, 11);
        for (let i = 0; i < 15; i++) {
            const x = ((i * 7.3) % TILE) - TILE / 2;
            const z = 3.3 + ((i * 1.7) % 7.5);
            b.blob(
                0.2 + (i % 3) * 0.08,
                i % 4 ? '#5f9e6e' : '#74b07c',
                x,
                LOW + 0.14,
                z,
                { facets: 1 },
            );
            b.blob(
                0.09,
                [C.blush, C.sun, C.paper][i % 3],
                x + 0.5,
                LOW + 0.1,
                z + 0.4,
                { facets: 1 },
            );
        }
        for (let i = 0; i < 7; i++) {
            const x = -10.5 + i * 3.5;
            const z = -4.6 - ((i * 2.3) % 4);
            b.cyl(0.14, 0.18, 1.1, C.wood, x, LOW, z, { sides: 8 });
            if (i % 2)
                b.add(new ConeGeometry(0.95, 2.3, 9), '#4b8a66', {
                    pos: [x, LOW + 2.1, z],
                });
            else b.blob(0.95, '#6aa772', x, LOW + 1.9, z, { facets: 2 });
        }
        for (const x of [-9, 3]) {
            b.cyl(0.06, 0.08, 3.6, C.wood, x, LOW, -3.4, { sides: 8 });
            b.box(1.1, 0.07, 0.07, C.wood, x, LOW + 3.1, -3.4);
        }
    });
