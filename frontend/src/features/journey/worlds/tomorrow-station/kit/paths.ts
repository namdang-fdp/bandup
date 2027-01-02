/** What stands between two spots, and the way round it. */
import type { Box } from '@/features/town/engine/walk';
import { away, type Spot } from '../../../street/logic/spot';

/** How much of the way from one spot to another is free, from 0 to 1. */
function free(a: Spot, b: Spot, blocks: readonly Box[], pad: number): number {
    return Math.min(
        1,
        ...blocks.map(([x0, x1, z0, z1]) => {
            let [from, to] = [0, 1];
            for (const [start, way, low, high] of [
                [a.x, b.x - a.x, x0 - pad, x1 + pad],
                [a.z, b.z - a.z, z0 - pad, z1 + pad],
            ]) {
                if (Math.abs(way) < 1e-9) {
                    if (start < low || start > high) return 1;
                    continue;
                }
                const [p, q] = [(low - start) / way, (high - start) / way];
                from = Math.max(from, Math.min(p, q));
                to = Math.min(to, Math.max(p, q));
            }
            return from < to ? from : 1;
        }),
    );
}
/** Whether a straight line from one spot to another keeps `pad` metres from these. */
export const isClear = (
    a: Spot,
    b: Spot,
    blocks: readonly Box[],
    pad = 0,
): boolean => free(a, b, blocks, pad) === 1;
/** How far you see in this direction before something is in the way. */
export const sight = (
    { x, z }: Spot,
    face: number,
    far: number,
    blocks: readonly Box[],
) =>
    far *
    free(
        { x, z },
        { x: x + Math.sin(face) * far, z: z + Math.cos(face) * far },
        blocks,
        0,
    );

/** Ways over known spots, for somebody who is `pad` metres wide to each side. */
export function createPaths(
    nodes: readonly Spot[],
    blocks: readonly Box[],
    pad = 0.3,
) {
    const clear = (a: Spot, b: Spot) => isClear(a, b, blocks, pad);
    const next = nodes.map((a, i) =>
        nodes.flatMap((b, j) => (i !== j && clear(a, b) ? [j] : [])),
    );
    /** The corners on the way to a spot, which is the last of them. Nothing when there is no way. */
    return function wayTo(from: Spot, to: Spot): Spot[] | undefined {
        if (clear(from, to)) return [to];
        const cost = nodes.map((node) =>
            clear(from, node) ? away(from, node) : Infinity,
        );
        const before = nodes.map(() => -1);
        const open = new Set(nodes.keys());
        let best: { cost: number; at: number } | undefined;
        while (open.size) {
            const at = [...open].reduce((a, b) => (cost[b] < cost[a] ? b : a));
            open.delete(at);
            if (cost[at] === Infinity || (best && cost[at] >= best.cost)) break;
            if (clear(nodes[at], to)) {
                const whole = cost[at] + away(nodes[at], to);
                if (!best || whole < best.cost) best = { cost: whole, at };
            }
            for (const j of next[at]) {
                const through = cost[at] + away(nodes[at], nodes[j]);
                if (through >= cost[j]) continue;
                cost[j] = through;
                before[j] = at;
            }
        }
        if (!best) return;
        const way: Spot[] = [to];
        for (let at = best.at; at >= 0; at = before[at]) way.unshift(nodes[at]);
        return way;
    };
}
