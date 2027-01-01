/** Where a speech bubble goes, in pixels: near the one who speaks, and never over a face. */
export type Round = { x: number; y: number; r: number };
export type Rect = { x0: number; x1: number; y0: number; y1: number };
type Size = { w: number; h: number };

export type Around = {
    bubble: Size;
    view: Size;
    /** The face of the one who speaks. */
    speaker: Round;
    /** Every other face. */
    faces: readonly Round[];
    /** Better left free: things to look at. */
    things: readonly Round[];
    /** What is written on the screen already. */
    written: readonly Rect[];
    /** Where it was a moment ago: it only moves when that is worth it. */
    last?: number;
};
export type Placed = Rect & { spot: number };

/** Pixels between a face and a bubble. */
const GAP = 14;
const EDGE = 8;
const WAYS = 16;
const FAR = [0, 40, 100, 180, 280];

/** Under the middle of the picture, over what is written there: for Bu, when Bu is not in it. */
export function placeBelow({
    bubble: { w, h },
    view,
    written,
}: Pick<Around, 'bubble' | 'view' | 'written'>): Rect {
    const x0 = (view.w - w) / 2;
    let y1 = view.h - 32;
    for (const area of written.toSorted((a, b) => b.y1 - a.y1))
        if (shared({ x0, x1: x0 + w, y0: y1 - h, y1 }, area))
            y1 = area.y0 - EDGE;
    return { x0, x1: x0 + w, y0: y1 - h, y1 };
}
/** No part of the face is in the picture. */
export const outside = ({ x, y, r }: Round, { w, h }: Size) =>
    x < -r || y < -r || x > w + r || y > h + r;

const limit = (value: number, low: number, high: number) =>
    Math.max(low, Math.min(Math.max(low, high), value));
const nearest = (
    { x0, x1, y0, y1 }: Rect,
    { x, y }: { x: number; y: number },
) => [limit(x, x0, x1), limit(y, y0, y1)];
/** How deep a circle reaches into a bubble. */
const reach = (rect: Rect, { x, y, r }: Round) => {
    const [px, py] = nearest(rect, { x, y });
    return Math.max(0, r - Math.hypot(px - x, py - y));
};
const shared = (a: Rect, b: Rect) =>
    Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
    Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/** Whether the way from the bubble to the speaker goes over somebody else. */
function crosses(rect: Rect, to: Round, { x, y, r }: Round) {
    const [ax, ay] = nearest(rect, to);
    const [dx, dy] = [to.x - ax, to.y - ay];
    const k = limit(
        ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1),
        0,
        1,
    );
    return Math.hypot(ax + dx * k - x, ay + dy * k - y) < r;
}

export function placeBubble({
    bubble: { w, h },
    view,
    speaker,
    faces,
    things,
    written,
    last,
}: Around): Placed {
    // Somebody out of the picture still speaks from its edge.
    const from = {
        r: speaker.r,
        x: limit(speaker.x, 0, view.w),
        y: limit(speaker.y, 0, view.h),
    };
    let best: Placed | undefined;
    let least = Infinity;
    for (let spot = 0; spot < WAYS * FAR.length; spot++) {
        const a = ((spot % WAYS) / WAYS) * Math.PI * 2;
        const [dx, dy] = [Math.sin(a), -Math.cos(a)];
        const off = from.r + GAP + FAR[Math.floor(spot / WAYS)];
        // Along this way until it is clear of the head
        const far = Math.min(
            (off + w / 2) / Math.abs(dx),
            (off + h / 2) / Math.abs(dy),
        );
        const cx = from.x + dx * far;
        const cy = from.y + dy * far;
        const x0 = limit(cx - w / 2, EDGE, view.w - w - EDGE);
        const y0 = limit(cy - h / 2, EDGE, view.h - h - EDGE);
        const rect = { x0, x1: x0 + w, y0, y1: y0 + h };
        const [px, py] = nearest(rect, from);
        let cost = Math.hypot(px - from.x, py - from.y) - from.r;
        // Over the head is where one looks for it.
        cost += (1 + dy) * 18 - (spot === last ? 45 : 0);
        for (const face of [speaker, ...faces]) {
            const deep = reach(rect, { ...face, r: face.r + GAP / 2 });
            if (deep) cost += 100_000 + deep * 1000;
        }
        for (const face of faces) if (crosses(rect, from, face)) cost += 400;
        for (const area of written) cost += shared(rect, area) && 3000;
        for (const thing of things) cost += reach(rect, thing) && 130;
        if (cost < least) [best, least] = [{ ...rect, spot }, cost];
    }
    return best!;
}

/** The little point of a bubble, as a path in its own pixels. */
export function tail(rect: Rect, { x, y, r }: Round) {
    const [w, h] = [rect.x1 - rect.x0, rect.y1 - rect.y0];
    const to = { x: x - rect.x0, y: y - rect.y0 };
    const beside = to.y >= 0 && to.y <= h;
    // It starts on the edge that looks at the speaker, away from the round corners.
    const at = beside
        ? { x: to.x < w / 2 ? 0 : w, y: limit(to.y, 20, h - 20) }
        : { x: limit(to.x, 24, w - 24), y: to.y < h / 2 ? 0 : h };
    const far = Math.hypot(to.x - at.x, to.y - at.y) || 1;
    const long = Math.max(8, Math.min(44, far - r));
    const tip = {
        x: at.x + ((to.x - at.x) / far) * long,
        y: at.y + ((to.y - at.y) / far) * long,
    };
    const [sx, sy] = beside ? [0, 9] : [9, 0];
    // Two pixels inside, so it covers the line of the bubble there.
    const ix = beside ? (at.x ? -3 : 3) : 0;
    const iy = beside ? 0 : at.y ? -3 : 3;
    const spots = [
        [at.x + ix - sx, at.y + iy - sy],
        [tip.x, tip.y],
        [at.x + ix + sx, at.y + iy + sy],
    ];
    return `M${spots.map((spot) => spot.map((n) => n.toFixed(1)).join(' ')).join('L')}`;
}
