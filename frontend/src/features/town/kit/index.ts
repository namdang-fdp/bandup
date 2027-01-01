import type { Box, Circle, Side, Use } from '../engine/walk';
import type { World } from '../engine/world';
import {
    backbar,
    barStool,
    bookcase,
    cafeTable,
    ceiling,
    counter,
    fridge,
    pendant,
    picture,
    post,
    rug,
    side,
    tiles,
} from './cafe';
import {
    basket,
    hopscotch,
    lamp,
    lights,
    menu,
    notices,
    pots,
    scooter,
    stencil,
    wires,
} from './decor';
import { house } from './houses';
import { age, board, floor, gate, low, pole, stairs, wall } from './street';
import {
    bench,
    bike,
    laundry,
    nap,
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

/** Something only one map has, built by that map. */
const own = (part: Part) => part;

export const kit = {
    age,
    backbar,
    barStool,
    basket,
    bench,
    bike,
    board,
    bookcase,
    cafeTable,
    ceiling,
    counter,
    floor,
    fridge,
    gate,
    hopscotch,
    house,
    lamp,
    laundry,
    lights,
    low,
    menu,
    nap,
    notices,
    own,
    pendant,
    picture,
    pole,
    post,
    pots,
    rug,
    scooter,
    side,
    stairs,
    stencil,
    table,
    tarp,
    tiles,
    tree,
    trellis,
    wall,
    well,
    wires,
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
        /** The wall it hangs on, to be hidden together with that. */
        side?: Side;
    } & (Parameters<Kit[K]> extends []
        ? { options?: undefined }
        : { options: Parameters<Kit[K]>[0] });
}[keyof Kit];
