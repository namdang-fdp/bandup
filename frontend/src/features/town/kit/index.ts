import type { Box, Circle, Use } from '../engine/walk';
import type { World } from '../engine/world';
import { house } from './houses';
import { board, floor, gate, low, pole, stairs, wall } from './street';
import {
    bench,
    bike,
    laundry,
    table,
    tarp,
    tree,
    trellis,
    well,
} from './things';

/** One thing on the map: how it looks, what it blocks, where you can be. Its front faces +z. */
export type Part = {
    draw(world: World): void;
    boxes?: Box[];
    circles?: Circle[];
    floors?: Box[];
    uses?: Use[];
};

export const kit = {
    bench,
    bike,
    board,
    floor,
    gate,
    house,
    laundry,
    low,
    pole,
    stairs,
    table,
    tarp,
    tree,
    trellis,
    wall,
    well,
};

type Kit = typeof kit;

export type Placed = {
    [K in keyof Kit]: {
        piece: K;
        at: readonly [x: number, z: number];
        /** Quarter turns. Pieces made of circles alone may stop in between. */
        turn?: number;
        /** Another number, another shape for whatever is random in it. */
        seed?: number;
    } & (Parameters<Kit[K]> extends []
        ? { options?: undefined }
        : { options: Parameters<Kit[K]>[0] });
}[keyof Kit];
