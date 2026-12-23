import { PlaneGeometry } from 'three';
import { newId } from '../engine/batch';
import { C } from '../engine/palette';
import type { Part } from '.';

type FloorOptions = {
    w: number;
    d: number;
    h?: number;
    color?: string;
    /** False for ground you can see but never stand on. */
    walkable?: boolean;
};

export function floor({
    w,
    d,
    h = 0,
    color = C.road,
    walkable = true,
}: FloorOptions): Part {
    return {
        draw({ inked }) {
            // The road shares one id, so its pieces join without a line.
            const id = h > 0 ? newId() : 0;
            if (h) {
                inked.box(w, h + 0.25, d, color, 0, -0.25, 0, { id });
                return;
            }
            // Only the top: sides would show as specks of ink in the joints.
            const cuts = (size: number) => Math.ceil(size / 1.2);
            inked.add(new PlaneGeometry(w, d, cuts(w), cuts(d)), color, {
                rot: [-Math.PI / 2, 0, 0],
                id,
            });
        },
        floors: walkable ? [[-w / 2, w / 2, -d / 2, d / 2, h]] : [],
    };
}

export function wall({
    w,
    h = 2.6,
    color = C.cream,
}: {
    w: number;
    h?: number;
    color?: string;
}): Part {
    return {
        draw: ({ inked }) => void inked.box(w, h, 0.3, color, 0, 0, 0),
        boxes: [[-w / 2, w / 2, -0.15, 0.15, h]],
    };
}

/** Stops walkers, but everyone sees over it. */
export function low({ w, look }: { w: number; look: 'rope' | 'hedge' }): Part {
    return {
        draw({ inked }) {
            if (look === 'hedge') {
                inked.box(w, 0.8, 0.3, C.leaf, 0, 0, 0);
                return;
            }
            const gaps = Math.ceil(w / 1.3);
            const step = (w - 0.3) / gaps;
            for (let i = 0; i <= gaps; i++) {
                const x = i * step - (w - 0.3) / 2;
                inked.cyl(0.15, 0.15, 0.06, C.wood, x, 0, 0);
                inked.cyl(0.05, 0.05, 0.8, C.wood, x, 0, 0);
                if (i < gaps)
                    inked.tube(
                        [
                            [x, 0.7, 0],
                            [x + step / 2, 0.55, 0],
                            [x + step, 0.7, 0],
                        ],
                        0.025,
                        C.sun,
                    );
            }
        },
        boxes: [[-w / 2, w / 2, -0.15, 0.15, 0.8]],
    };
}

/** Locked, with bars to look through. */
export function gate({ w }: { w: number }): Part {
    return {
        draw({ inked }) {
            for (const side of [-1, 1])
                inked.box(0.2, 2.2, 0.2, C.pink, side * (w / 2 - 0.1), 0, 0);
            for (const y of [0.2, 1.9])
                inked.box(w - 0.4, 0.06, 0.06, C.pink, 0, y, 0);
            for (let x = 0.4 - w / 2; x < w / 2 - 0.3; x += 0.25)
                inked.box(0.04, 1.8, 0.04, C.pink, x, 0.15, 0);
        },
        boxes: [[-w / 2, w / 2, -0.1, 0.1, 2.2]],
    };
}

/** Scenery: climbs away from its front. */
export function stairs({ w, steps }: { w: number; steps: number }): Part {
    return {
        draw({ inked }) {
            for (let i = 0; i < steps; i++)
                inked.box(
                    w,
                    0.2 * (i + 1),
                    0.4,
                    C.pave,
                    0,
                    0,
                    -0.4 * (i + 0.5),
                );
        },
    };
}

export function pole({ r }: { r: number }): Part {
    return {
        draw({ inked }) {
            inked.cyl(r * 0.7, r, 7, C.pave, 0, 0, 0, { sides: 9 });
            inked.box(1.5, 0.1, 0.1, C.wood, 0, 6.5, 0);
        },
        circles: [[0, 0, r]],
    };
}

/** A name plate fixed to whatever is behind it. */
export function board({
    text,
    w,
    y,
}: {
    text: string;
    w: number;
    y: number;
}): Part {
    const colors = { background: C.blue, color: C.paper };
    return {
        draw({ inked, sign }) {
            inked.box(w, 0.36, 0.06, C.blue, 0, y, 0);
            sign(text, w - 0.06, 0.3, 0, y + 0.18, 0.05, colors);
        },
    };
}
