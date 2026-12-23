import { Matrix4, PerspectiveCamera, Texture, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { createPlayer, stepPlayer } from '@/features/town/engine/player';
import { MOODS, SHADOW, shadowCentre } from '@/features/town/engine/sky';
import { createView } from '@/features/town/engine/view';
import {
    BODY,
    collide,
    nearby,
    type Box,
    type Place,
} from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace, toZones } from '@/features/town/kit/assemble';
import { alley, alleyMap } from '@/features/town/maps/alley';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

/** Finer than the gaps a walker fits through. */
const STEP = 0.1;
type Spot = readonly [x: number, z: number];

const inside = ([x0, x1, z0, z1]: Box, x: number, z: number) =>
    x >= x0 && x <= x1 && z >= z0 && z <= z1;
const onGround = ({ floors }: Place, [x, z]: Spot) =>
    floors.some((floor) => inside(floor, x, z));

const around = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
] as const;
type Known = { cells: ReadonlySet<string>; rim: readonly Spot[] };

/** Walks everywhere there is room, onwards from what is known. Stops at the first spot off the ground. */
function explore(place: Place, known?: Known) {
    const seen = new Set<string>(['0,0']);
    const spots: Spot[] = [];
    const rim: Spot[] = [];
    const queue: Spot[] = known ? [...known.rim] : [[0, 0]];
    for (let cell = queue.pop(); cell; cell = queue.pop()) {
        let open = true;
        for (const [di, dj] of around) {
            const [i, j] = [cell[0] + di, cell[1] + dj];
            const key = `${i},${j}`;
            if (seen.has(key) || known?.cells.has(key)) continue;
            const spot: Spot = [
                place.spawn.x + i * STEP,
                place.spawn.z + j * STEP,
            ];
            const [x, z] = collide(place, ...spot);
            if (Math.hypot(x - spot[0], z - spot[1]) > 1e-6) {
                open = false;
                continue;
            }
            if (!onGround(place, spot))
                return { cells: seen, rim, spots, escape: spot };
            seen.add(key);
            spots.push(spot);
            queue.push([i, j]);
        }
        if (!open) rim.push(cell);
    }
    return { cells: seen, rim, spots, escape: undefined };
}
const all = explore(alley);
const { spots } = all;
const away = ({ x, z }: { x: number; z: number }, spot: Spot) =>
    Math.hypot(spot[0] - x, spot[1] - z);

/** Walls you cannot see over. */
const tall = alley.boxes.filter(([, , , , top, bottom]) => top > 2 && !bottom);
function sees([ax, az]: Spot, [bx, bz]: Spot) {
    return !tall.some(([x0, x1, z0, z1]) => {
        // How far along the line it is between the two sides, both ways.
        const [u0, u1] = [(x0 - ax) / (bx - ax), (x1 - ax) / (bx - ax)];
        const [v0, v1] = [(z0 - az) / (bz - az), (z1 - az) / (bz - az)];
        const enters = Math.max(Math.min(u0, u1), Math.min(v0, v1), 0);
        const leaves = Math.min(Math.max(u0, u1), Math.max(v0, v1), 1);
        return enters < leaves;
    });
}
/** Where the camera is when the page opens. */
const opening: Spot = [0, 5.2];
const well: Spot = [-14.3, -45.3];

it('starts clear of everything', () => {
    const { x, z } = alley.spawn;
    expect(collide(alley, x, z)).toEqual([x, z]);
});

it('has no way out', () => {
    expect(all.escape).toBeUndefined();
    expect(spots.length).toBeGreaterThan(25_000);
});

it('would notice a missing wall', () => {
    const closing = alleyMap.filter(
        (placed) =>
            ['house', 'wall', 'gate'].includes(placed.piece) ||
            (placed.piece === 'low' && placed.options.look === 'rope'),
    );
    expect(closing.length).toBeGreaterThan(30);
    const unnoticed = closing.filter((gone) => {
        const rest = alleyMap.filter((placed) => placed !== gone);
        return !explore(toPlace(rest, alley.spawn), all).escape;
    });
    expect(unnoticed).toEqual([]);
});

it('reaches every seat, door and standing spot', () => {
    const count = { seat: 0, door: 0, stand: 0, tile: 0 };
    for (const use of alley.uses) {
        count[use.kind]++;
        const spot = spots.reduce((best, next) =>
            away(use, next) < away(use, best) ? next : best,
        );
        expect(away(use, spot)).toBeLessThan(use.kind === 'seat' ? 0.6 : 0.3);
        // Standing there, that is the one you are offered.
        expect(nearby(alley, ...spot)).toBe(
            use.kind === 'seat' || use.kind === 'door' ? use : undefined,
        );
    }
    expect(count).toEqual({ seat: 13, door: 1, stand: 2, tile: 6 });
});

it('takes about half a minute to walk to the well', () => {
    const player = createPlayer(alley);
    const forward = { x: 0, z: -1, run: false, jump: false, use: false };
    let seconds = 0;
    for (const [x, z] of [
        [0, -26.1],
        [-12, -26.1],
        [-12, -46.5],
    ])
        while (Math.hypot(player.x - x, player.z - z) > 0.3 && seconds < 60) {
            const yaw = Math.atan2(player.x - x, player.z - z);
            stepPlayer(player, forward, yaw, 1 / 60, alley);
            seconds += 1 / 60;
        }
    expect(seconds).toBeGreaterThan(28);
    expect(seconds).toBeLessThan(33);
});

it('keeps the camera back all along the lane, however close to a wall', () => {
    /** Leaves room behind the camera at both ends of a stretch. */
    const ROOM = 5.5;
    const camera = new PerspectiveCamera();
    const short: string[] = [];
    let checked = 0;
    function look(x: number, z: number, along: number) {
        // Nobody can stand there
        if (collide(alley, x, z).join() !== [x, z].join()) return;
        // At the top of a jump, straight on, and turned to either side
        for (const [air, degrees, least] of [
            [0.5, 0, 5.1],
            [0, 0, 5.1],
            [0, 5, 3.5],
            [0, -5, 3.5],
            [0, 15, 1.9],
            [0, -15, 1.9],
            [0, 25, 0.85],
            [0, -25, 0.85],
        ]) {
            checked++;
            const me = { ...createPlayer(alley), x, z, y: 0, air };
            const yaw = along + (degrees * Math.PI) / 180;
            const view = { yaw, pitch: 0.3, zoom: 5.4 };
            // Long enough to settle
            const distance = createView(me, 5.4).follow(
                camera,
                me,
                view,
                9,
                alley,
            );
            if (distance < least)
                short.push(`${x},${z} ${along} ${degrees}: ${distance}`);
        }
    }
    function stretch(
        from: Spot,
        to: Spot,
        width: number,
        open: { start?: boolean; end?: boolean } = {},
    ) {
        const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
        const length = Math.hypot(dx, dz);
        const [ux, uz] = [dx / length, dz / length];
        const yaw = Math.atan2(-ux, -uz);
        const side = width / 2 - BODY;
        for (let along = 0; along <= length; along += 0.5)
            for (let k = -1; k <= 1; k += 0.25) {
                const x = from[0] + ux * along - uz * k * side;
                const z = from[1] + uz * along + ux * k * side;
                if (open.start || along > ROOM) look(x, z, yaw);
                if (open.end || length - along > ROOM)
                    look(x, z, yaw + Math.PI);
            }
    }
    stretch([0, 2], [0, -27.8], 3.6, { start: true });
    stretch([1.8, -26.1], [-13.6, -26.1], 3.4);
    stretch([-12, -24.4], [-12, -42], 3.2, { end: true });
    expect(checked).toBeGreaterThan(4000);
    expect(short).toEqual([]);
});

it('shows the café from the start', () => {
    let metres = 0;
    for (let x = -9.8; x <= -1.8; x += 0.25)
        if (sees(opening, [x, -18.95])) metres += 0.25;
    expect(metres).toBeGreaterThan(2);
});

it('keeps the well a surprise, and shows the stairs from it', () => {
    expect(sees(opening, well)).toBe(false);
    expect(sees([-5, -16], well)).toBe(false);
    expect(sees([-12, -47], [-12, -51.9])).toBe(true);
});

it('casts shadows on all the ground in sight', () => {
    // Or they pop up in the distance as you walk. Every half metre is close enough.
    const some = spots.filter((spot) =>
        spot.every((at) => Math.round(at / STEP) % 5 === 0),
    );
    const suns = Object.values(MOODS).map(({ sunAt }) =>
        new Matrix4()
            .lookAt(new Vector3(...sunAt), new Vector3(), new Vector3(0, 1, 0))
            .invert(),
    );
    const at = new Vector3();
    let reach = 0;
    for (const from of some) {
        const [x, z] = shadowCentre(...from);
        for (const to of some)
            for (const sun of suns) {
                at.set(to[0] - x, 0, to[1] - z).applyMatrix4(sun);
                const far = Math.max(Math.abs(at.x), Math.abs(at.y));
                if (far > reach && sees(from, to)) reach = far;
            }
    }
    expect(reach).toBeGreaterThan(25);
    expect(reach).toBeLessThan(SHADOW);
});

it('turns pieces with straight sides by whole quarters', () => {
    const crooked = alleyMap.filter(
        (placed) =>
            toPlace([placed], alley.spawn).boxes.length > 0 &&
            !Number.isInteger(placed.turn ?? 0),
    );
    expect(crooked).toEqual([]);
});

it('has no two walls inside each other', () => {
    const walls = alley.boxes.filter(([, , , , , bottom]) => !bottom);
    const clashes = walls.flatMap(([x0, x1, z0, z1], i) =>
        walls.slice(i + 1).filter(([a0, a1, b0, b1]) => {
            const w = Math.min(x1, a1) - Math.max(x0, a0);
            const d = Math.min(z1, b1) - Math.max(z0, b0);
            return w > 0.02 && d > 0.02 && w * d > 0.4;
        }),
    );
    expect(clashes).toEqual([]);
});

/** What stops walkers: a box, or a circle as a box without size and `r` around it. */
type Solid = { box: Box; r: number };
const solidsOf = ({ boxes, circles }: Place): Solid[] => [
    ...boxes
        .filter(([, , , , , bottom]) => !bottom)
        .map((box) => ({ box, r: 0 })),
    ...circles.map(([x, z, r]) => ({ box: [x, x, z, z, 0] as const, r })),
];
const outside = ({ box: [x0, x1, z0, z1], r }: Solid, x: number, z: number) =>
    Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) - r;

/** Leans on every gap a little narrower than a walker, and lists where that leads if you cannot walk there. */
function squeezes(place: Place, { cells, rim }: Known) {
    const solids = solidsOf(place);
    const gaps = solids.flatMap((a, i) =>
        solids.slice(i + 1).flatMap((b) => {
            const [ax0, ax1, az0, az1] = a.box;
            const [bx0, bx1, bz0, bz1] = b.box;
            const wide =
                Math.hypot(
                    Math.max(ax0 - bx1, bx0 - ax1, 0),
                    Math.max(az0 - bz1, bz0 - az1, 0),
                ) -
                a.r -
                b.r;
            if (wide < 0.25 || wide >= BODY * 2) return [];
            // All of the ground between the two, however long.
            const x = [Math.max(ax0, bx0), Math.min(ax1, bx1)];
            const z = [Math.max(az0, bz0), Math.min(az1, bz1)];
            const box: Box = [
                Math.min(...x),
                Math.max(...x),
                Math.min(...z),
                Math.max(...z),
                0,
            ];
            return [{ box, r: 0 }];
        }),
    );
    const known = (x: number, z: number) => {
        const i = Math.round((x - place.spawn.x) / STEP);
        const j = Math.round((z - place.spawn.z) / STEP);
        for (let di = -2; di <= 2; di++)
            for (let dj = -2; dj <= 2; dj++)
                if (cells.has(`${i + di},${j + dj}`)) return true;
        return false;
    };
    return rim.flatMap(([i, j]) => {
        const from: Spot = [place.spawn.x + i * STEP, place.spawn.z + j * STEP];
        if (!gaps.some((gap) => outside(gap, ...from) < 1)) return [];
        return [0, 1, 2, 3, 4, 5, 6, 7].flatMap((eighth) => {
            const way = (eighth * Math.PI) / 4;
            let [x, z] = from;
            // As far as you run in one frame, a dozen times
            for (let n = 0; n < 12; n++)
                [x, z] = collide(
                    place,
                    x + Math.sin(way) * 0.06,
                    z + Math.cos(way) * 0.06,
                );
            return known(x, z) ? [] : [`${x.toFixed(1)},${z.toFixed(1)}`];
        });
    });
}

it('lets nobody squeeze through a gap narrower than they are', () => {
    expect(squeezes(alley, all)).toEqual([]);
});

it.each([
    [
        'short',
        [
            { piece: 'wall', at: [-1.1, -23], options: { w: 1.4 } },
            { piece: 'wall', at: [1.11, -23], options: { w: 2.3 } },
        ],
    ],
    [
        'long',
        [
            { piece: 'wall', at: [-0.32, -10], turn: 1, options: { w: 4 } },
            { piece: 'wall', at: [0.32, -10], turn: 1, options: { w: 4 } },
        ],
    ],
] satisfies [string, Placed[]][])('would notice such a gap, %s', (_, walls) => {
    const narrow = toPlace([...alleyMap, ...walls], alley.spawn);
    expect(squeezes(narrow, explore(narrow))).not.toEqual([]);
});

/** How far things may stick out of what stops you, before you walk or look through them: 0.25, and what the bend adds. */
const LOOSE = 0.3;

/** Points along every edge of what is drawn. A trunk has corners at its ends only. */
function* outline(placed: Placed) {
    const { position } = toZones([placed], 'Sign')[0].inked.attributes;
    const [a, b] = [new Vector3(), new Vector3()];
    for (let i = 0; i < (position?.count ?? 0); i++) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i % 3 === 2 ? i - 2 : i + 1);
        const steps = Math.ceil(a.distanceTo(b) / 0.2);
        for (let step = 0; step < steps; step++)
            yield a
                .clone()
                .lerp(b, step / steps)
                .toArray();
    }
}

/** Whatever is drawn where a walker's body or the camera goes, although nothing says it is there. */
function sticksOut(list: readonly Placed[]) {
    const solids = solidsOf(alley);
    const tall = alley.boxes.filter(([, , , , top]) => top > 2);
    return list.flatMap((placed) => {
        let worst = 0;
        for (const [x, y, z] of outline(placed)) {
            const body = y > 0.3 && y < 1.4;
            // Awnings meet their wall just above 2 m, well under the camera.
            const lens = y > 2.1 && y < 2.95;
            if (!body && !lens) continue;
            const near = body
                ? solids
                : [
                      ...tall
                          // A balcony overhead says nothing about what hangs under it.
                          .filter(
                              ([, , , , top, bottom = 0]) =>
                                  y > bottom - 0.15 && y < top + 0.15,
                          )
                          .map((box) => ({ box, r: 0 })),
                      // The camera may pass through trunks and posts: they are thin.
                      ...solids.filter(({ r }) => r),
                  ];
            const far = Math.min(...near.map((solid) => outside(solid, x, z)));
            if (far <= Math.max(worst, LOOSE)) continue;
            // Behind the gate or outside the rope it bothers nobody.
            if (spots.some((spot) => away({ x, z }, spot) < 1)) worst = far;
        }
        return worst
            ? [`${placed.piece} at ${placed.at}: ${worst.toFixed(2)}`]
            : [];
    });
}

it('keeps clear of walkers and the camera', () => {
    expect(sticksOut(alleyMap)).toEqual([]);
});

it('would notice something hanging under a balcony', () => {
    const loose: Placed = {
        piece: 'board',
        at: [1.2, -3.3],
        turn: 3,
        options: { text: 'x', w: 2, y: 2.2 },
    };
    expect(sticksOut([loose])).toHaveLength(1);
});

it('would notice a trunk you can walk through', () => {
    // No corner of it is at the height of a body: it only passes there.
    expect(
        sticksOut([{ piece: 'tree', at: [0, -10], options: { r: 0.3 } }]),
    ).toHaveLength(1);
});

it('stays light enough to draw', () => {
    const triangles = toZones(alleyMap, 'Sign')
        .flatMap(({ inked, glow, ticks }) => [inked, glow, ticks])
        .reduce(
            (sum, { attributes }) =>
                sum + (attributes.position?.count ?? 0) / 3,
            0,
        );
    expect(triangles).toBeLessThan(150_000);
});

it('sounds like stone in the well yard', () => {
    // Steps go by the height of the ground.
    expect(alley.groundAt(-12, -47)).toBeGreaterThan(0);
});
