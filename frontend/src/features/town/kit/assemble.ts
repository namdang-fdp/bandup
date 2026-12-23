import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BufferGeometry } from 'three';
import type { Box, Circle, Place, Side, Use } from '../engine/walk';
import { createWorld, type WorldGeometry } from '../engine/world';
import { kit, type Part, type Placed } from '.';

/** Metres along the side of a zone. Zones out of sight are not drawn, so scenery as wide as the map gets its own. */
const ZONE = 12;
/** Ground must run out before the edge does, or the edge would hide a gap in the walls. */
const MARGIN = 2;

// TypeScript cannot see that a piece and its options belong together.
const partOf = ({ piece, options }: Placed) =>
    (kit[piece] as (options: Placed['options']) => Part)(options);

const angle = ({ turn = 0 }: Placed) => (turn * Math.PI) / 2;

/** What the list means to someone walking: walls, ground, seats and doors. */
export function toPlace(list: readonly Placed[], spawn: Place['spawn']): Place {
    const boxes: Box[] = [];
    const circles: Circle[] = [];
    const floors: Box[] = [];
    const uses: Use[] = [];
    for (const placed of list) {
        const part = partOf(placed);
        const [x, z] = placed.at;
        const cos = Math.cos(angle(placed));
        const sin = Math.sin(angle(placed));
        // The same turn as `Batch.at`, or walls would not be where they look.
        const move = (a: number, b: number): [x: number, z: number] => [
            x + a * cos + b * sin,
            z - a * sin + b * cos,
        ];
        const moveBox = ([x0, x1, z0, z1, ...heights]: Box): Box => {
            const [ax, az] = move(x0, z0);
            const [bx, bz] = move(x1, z1);
            return [
                Math.min(ax, bx),
                Math.max(ax, bx),
                Math.min(az, bz),
                Math.max(az, bz),
                ...heights,
            ];
        };
        boxes.push(...(part.boxes ?? []).map(moveBox));
        floors.push(...(part.floors ?? []).map(moveBox));
        circles.push(
            ...(part.circles ?? []).map(([a, b, r]): Circle => [
                ...move(a, b),
                r,
            ]),
        );
        for (const use of part.uses ?? []) {
            const [ux, uz] = move(use.x, use.z);
            uses.push({ ...use, x: ux, z: uz, face: use.face + angle(placed) });
        }
    }
    return {
        spawn,
        edge: {
            x0: Math.min(...floors.map(([x0]) => x0)) - MARGIN,
            x1: Math.max(...floors.map(([, x1]) => x1)) + MARGIN,
            z0: Math.min(...floors.map(([, , z0]) => z0)) - MARGIN,
            z1: Math.max(...floors.map(([, , , z1]) => z1)) + MARGIN,
        },
        boxes,
        circles,
        floors,
        uses,
        groundAt: (x, z) =>
            floors.reduce(
                (height, [x0, x1, z0, z1, top]) =>
                    x >= x0 && x <= x1 && z >= z0 && z <= z1
                        ? Math.max(height, top)
                        : height,
                0,
            ),
    };
}

/** One wall of a room with everything on it, one lamp overhead, or things close together. */
export type Zone = WorldGeometry & { side?: Side; lamp?: Placed['at'] };

/** Everything there is to see, one set of meshes for each zone. */
export function toZones(list: readonly Placed[], family: string): Zone[] {
    const zones = new Map<
        string,
        Pick<Zone, 'side' | 'lamp'> & { pieces: WorldGeometry[] }
    >();
    for (const placed of list) {
        const [x, z] = placed.at;
        // Its own world, so its shape never depends on its neighbours.
        const world = createWorld(placed.seed ?? 1, family);
        world.inked.at(x, 0, z, angle(placed), () =>
            partOf(placed).draw(world),
        );
        const scenery =
            placed.piece === 'floor' && placed.options.walkable === false;
        const { side } = placed;
        const lamp = placed.piece === 'pendant' ? placed.at : undefined;
        const key =
            side ??
            lamp?.join('/') ??
            (scenery
                ? 'scenery'
                : `${Math.floor(x / ZONE)},${Math.floor(z / ZONE)}`);
        const zone = zones.get(key) ?? { side, lamp, pieces: [] };
        zone.pieces.push(world.finish());
        zones.set(key, zone);
    }
    return [...zones.values()].map(({ side, lamp, pieces }) => {
        const merge = (
            layer: 'inked' | 'glow' | 'ticks' | 'pools',
        ): BufferGeometry => join(pieces.map((piece) => piece[layer]));
        return {
            side,
            lamp,
            inked: merge('inked'),
            glow: merge('glow'),
            ticks: merge('ticks'),
            pools: merge('pools'),
            signs: pieces.flatMap(({ signs }) => signs),
        };
    });
}

function join(geometries: BufferGeometry[]) {
    const drawn = geometries.filter((g) => g.hasAttribute('position'));
    return drawn.length ? mergeGeometries(drawn) : geometries[0];
}
