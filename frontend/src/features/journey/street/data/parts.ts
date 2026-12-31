/** The pieces only this street has. Grey boxes first. */
import type { Box } from '@/features/town/engine/walk';
import type { Part, Placed } from '@/features/town/kit';

const own = (at: Placed['at'], part: Part, seed = 1): Placed => ({
    piece: 'own',
    at,
    seed,
    options: part,
});

/** A box from corner to corner. Without a colour it only stands in the way. */
export function block(
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    h: number,
    color: string | null,
    /** Hangs this high. */
    y = 0,
): Placed {
    const [w, d] = [x1 - x0, z1 - z0];
    const box: Box = [-w / 2, w / 2, -d / 2, d / 2, h, y || undefined];
    return own([(x0 + x1) / 2, (z0 + z1) / 2], {
        draw: ({ inked }) => {
            if (color) inked.box(w, h - y, d, color, 0, y, 0);
        },
        boxes: [box],
    });
}

export const wallX = (x0: number, x1: number, z: number, h: number) =>
    block(x0, x1, z - 0.1, z + 0.1, h, '#cdb7c9');
export const wallZ = (x: number, z0: number, z1: number, h: number) =>
    block(x - 0.1, x + 0.1, z0, z1, h, '#cdb7c9');

export const ground = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    look: { h?: number; color?: string; walkable?: boolean } = {},
): Placed => ({
    piece: 'floor',
    at: [(x0 + x1) / 2, (z0 + z1) / 2],
    options: { w: x1 - x0, d: z1 - z0, ...look },
});

type Home = {
    floors: number;
    wall: string;
    seed?: number;
    d?: number;
    awning?: boolean;
    plain?: boolean;
    shop?: 'florist';
};
/** A house with its front at `z`, looking south. */
export const home = (
    x0: number,
    x1: number,
    z: number,
    { floors, wall, d = 2.6 }: Home,
): Placed => block(x0, x1, z - d, z, 3 + floors * 1.95, wall);

export const shelf = (x0: number, x1: number, z0: number, z1: number) =>
    block(x0, x1, z0, z1, 2.1, '#b87a52');
export const counter = (x0: number, x1: number, z0: number, z1: number) =>
    block(x0, x1, z0, z1, 0.95, '#f6d98f');
export const stall = (x0: number, x1: number, z0: number, z1: number) =>
    block(x0, x1, z0, z1, 2.6, '#d9534f');

const STEPS = 6;
/** Up to a terrace that leads nowhere. */
export const stairs = (x0: number, x1: number, z: number): Placed[] => [
    ...Array.from({ length: STEPS }, (_, i) =>
        ground(x0, x1, z - 0.4 * (i + 1), z - 0.4 * i, {
            h: 0.18 * (i + 1),
            color: '#ecd9cf',
        }),
    ),
    ground(x0, x1, z - 4.6, z - 0.4 * STEPS, {
        h: 0.18 * (STEPS + 1),
        color: '#ecd9cf',
    }),
    wallX(x0, x1, z - 4.7, 2.3),
    wallZ(x0, z - 4.6, z, 2.1),
    wallZ(x1, z - 4.6, z, 2.1),
];
