import {
    type BufferGeometry,
    DoubleSide,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    PerspectiveCamera,
    Raycaster,
    Texture,
    Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
    buildBody,
    COMPANY,
    MAGGIE,
    type Look,
} from '@/features/town/engine/body';
import { buildCat } from '@/features/town/engine/cat';
import { createPlayer, stepPlayer } from '@/features/town/engine/player';
import {
    moodNames,
    MOODS,
    SHADOW,
    shadowCentre,
    type Mood,
} from '@/features/town/engine/sky';
import { createView, inSight } from '@/features/town/engine/view';
import { BODY, collide, type Place } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace, toZones } from '@/features/town/kit/assemble';
import { alley, alleyMap } from '@/features/town/maps/alley';
import { cafe } from '@/features/town/maps/cafe';
import {
    away,
    countReached,
    explore,
    outline,
    outside,
    solidsOf,
    squeezes,
    STEP,
    trianglesOf,
    type Spot,
} from './map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

const all = explore(alley);
const { spots } = all;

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
    expect(countReached(alley, spots)).toEqual({
        seat: 13,
        door: 1,
        stand: 2,
        tile: 6,
    });
});

it('has Maggie in front of her awning, and you walk round her', () => {
    const { x, z } = alley.uses.find(
        (use) => use.kind === 'stand' && use.name === 'maggie',
    )!;
    // The awning reaches 1.1 m from the wall at 2.8.
    expect(x).toBeLessThan(1.7);
    expect(collide(alley, x, z)).not.toEqual([x, z]);
    // The other side of the lane stays wide enough for two.
    expect(collide(alley, x - 0.9, z)).toEqual([x - 0.9, z]);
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
            const distance = createView().follow(camera, me, view, 9, alley);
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

/** Spots by square metre: looking through all of them for every point took seconds. */
const squares = Map.groupBy(spots, (spot) => spot.map(Math.floor).join());
function walkedNear(x: number, z: number) {
    const [i, j] = [Math.floor(x), Math.floor(z)];
    for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++)
            if (
                squares
                    .get(`${i + di},${j + dj}`)
                    ?.some((spot) => away({ x, z }, spot) < 1)
            )
                return true;
    return false;
}

/** Whatever is drawn where a walker's body or the camera goes, although nothing says it is there. */
function sticksOut(list: readonly Placed[]) {
    const solids = solidsOf(alley);
    const tall = alley.boxes.filter(([, , , , top]) => top > 2);
    return list.flatMap((placed) => {
        let worst = 0;
        // Most points are next to the same thing as the one before.
        let last: (typeof solids)[number] | undefined;
        for (const [x, y, z] of outline(placed)) {
            const body = y > 0.3 && y < 1.4;
            // Awnings meet their wall just above 2 m, well under the camera.
            const lens = y > 2.1 && y < 2.95;
            if (!body && !lens) continue;
            if (body && last && outside(last, x, z) <= LOOSE) continue;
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
            if (body) {
                last = solids.find((solid) => outside(solid, x, z) <= LOOSE);
                if (last) continue;
            }
            const far = Math.min(...near.map((solid) => outside(solid, x, z)));
            if (far <= Math.max(worst, LOOSE)) continue;
            // Behind the gate or outside the rope it bothers nobody.
            if (walkedNear(x, z)) worst = far;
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
    expect(trianglesOf(alleyMap)).toBeLessThan(145_200);
});

it('stays light enough with everyone in it', () => {
    const size = (parts: object) =>
        (Object.values(parts) as BufferGeometry[]).reduce(
            (sum, { attributes }) => sum + attributes.position.count / 3,
            0,
        );
    const maggie = buildBody(MAGGIE);
    const people = size(maggie) + size({ a: maggie.leg, b: maggie.arm });
    const cat = size(buildCat());
    expect(cat).toBeLessThan(1_100);
    expect(trianglesOf(alleyMap) + people + cat).toBeLessThan(150_000);
});

it('stays light enough with eleven others in it', () => {
    const size = (parts: object) =>
        (Object.values(parts) as BufferGeometry[]).reduce(
            (sum, { attributes }) =>
                sum + (attributes.position?.count ?? 0) / 3,
            0,
        );
    const whole = (look: Look) => {
        const body = buildBody(look);
        return size(body) + size({ a: body.leg, b: body.arm });
    };
    const heaviest = Math.max(...COMPANY.map(whole));
    // Twenty in the shadow under them
    expect(heaviest + 20).toBeLessThanOrEqual(1_800);
    const neighbours = whole(MAGGIE) + size(buildCat());
    const all = trianglesOf(alleyMap) + neighbours + 11 * (heaviest + 20);
    expect(all).toBeLessThan(172_000);
});

it('keeps the flowers over the yard out of your picture, on every seat there', () => {
    const [{ inked }] = toZones(
        alleyMap.filter(({ piece }) => piece === 'trellis'),
        'Sign',
    );
    const flowers = new Mesh(
        inked,
        new MeshBasicMaterial({ side: DoubleSide }),
    );
    const seats = alley.uses.filter(
        ({ kind, x, z }) => kind === 'seat' && x < -2 && z < -13 && z > -19,
    );
    expect(seats).toHaveLength(9);
    const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
    const way = new Vector3();
    const hidden: string[] = [];
    for (const { x, z } of seats)
        for (let i = 0; i < 24; i++)
            for (const pitch of [0.1, 0.3, 0.6, 1]) {
                const me = { ...createPlayer(alley), x, z };
                const look = { yaw: (i * Math.PI) / 12, pitch, zoom: 5.4 };
                createView().follow(camera, me, look, 1, alley);
                way.set(x, me.y + 0.95, z).sub(camera.position);
                const ray = new Raycaster(
                    camera.position,
                    way.clone().normalize(),
                    0,
                    way.length(),
                );
                // A post is thin, and gone again a step to the side.
                const flower = ray
                    .intersectObject(flowers)
                    .some(({ point }) => point.y > 2.9);
                if (flower) hidden.push(`${x},${z} ${i * 15}° ${pitch}`);
            }
    expect(hidden).toEqual([]);
});

it('lays the light of a string of bulbs on top of the ground', () => {
    const lit = alleyMap.filter(
        (placed) => placed.piece === 'lights' && placed.options.pool,
    );
    expect(lit).toHaveLength(3);
    for (const [{ pools }] of lit.map((placed) => toZones([placed], 'Sign'))) {
        pools.computeBoundingBox();
        const { x, y, z } = pools.boundingBox!.getCenter(new Vector3());
        expect(y).toBeGreaterThan(alley.groundAt(x, z));
    }
});

it('sounds like stone in the well yard', () => {
    // Steps go by the height of the ground.
    expect(alley.groundAt(-12, -47)).toBeGreaterThan(0);
});

describe('the cat', () => {
    const naps = alley.uses.filter((use) => use.kind === 'nap');
    const nearest = ({ x, z }: { x: number; z: number }) =>
        spots.reduce((best, spot) =>
            away({ x, z }, spot) < away({ x, z }, best) ? spot : best,
        );
    /** The naps you see from here, looking this way. */
    function seen(
        [x, z]: Spot,
        yaw: number,
        { pitch = 0.3, zoom = 5.4, place = alley as Place } = {},
    ): Mood[] {
        const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
        const me = { ...createPlayer(place), x, z, y: place.groundAt(x, z) };
        const look = { yaw, pitch, zoom };
        createView().follow(camera, me, look, 9, place);
        return naps
            .filter((nap) =>
                inSight(
                    camera,
                    place,
                    new Vector3(nap.x, nap.height + 0.2, nap.z),
                ),
            )
            .map(({ mood }) => mood);
    }

    it('has one nap for each time of day, on top of something', () => {
        expect(naps.map(({ mood }) => mood)).toEqual(moodNames);
        const drawn = toZones(alleyMap, 'Sign').map(
            ({ inked }) =>
                new Mesh(inked, new MeshBasicMaterial({ side: DoubleSide })),
        );
        const down = new Vector3(0, -1, 0);
        for (const { x, z, height } of naps) {
            const above = new Vector3(x, height + 0.6, z);
            const [hit] = new Raycaster(above, down).intersectObjects(drawn);
            expect(Math.abs(hit.point.y - height)).toBeLessThan(0.08);
        }
    });

    it('lets you walk up to it, and leaves the seats to you', () => {
        const seats = alley.uses.filter(({ kind }) => kind === 'seat');
        for (const nap of naps) {
            expect(away(nap, nearest(nap))).toBeLessThan(1);
            for (const { x, z } of seats)
                expect(away(nap, [x, z])).toBeGreaterThan(0.6);
        }
    });

    it('is seen by whoever walks up to it', () => {
        for (const nap of naps) {
            const spot = nearest(nap);
            const yaw = Math.atan2(spot[0] - nap.x, spot[1] - nap.z);
            expect(seen(spot, yaw)).toContain(nap.mood);
        }
    });

    it('is seen round a corner, where the camera would not fit', () => {
        expect(seen([0.1, 0], Math.PI / 6, { pitch: 0.1 })).toContain(
            'morning',
        );
    });

    it('is seen past a corner and over a wall, from far behind you', () => {
        const over: [Spot, number, number, number, Mood][] = [
            [[-2.2, -16.2], 3.44, 0.22, 12.6, 'dusk'],
            [[-2.6, -8.4], 0.24, 0.97, 12.3, 'dusk'],
            [[1.9, -48.2], -1.11, 0.77, 8.2, 'night'],
            [[-0.9, -14.4], 5.1, 0.42, 13.3, 'dusk'],
            [[1.1, -11.3], 4.9, 0.38, 14, 'dusk'],
        ];
        expect(
            over.filter(
                ([spot, yaw, pitch, zoom, mood]) =>
                    !seen(spot, yaw, { pitch, zoom }).includes(mood),
            ),
        ).toEqual([]);
    });

    it('is seen through the window of the café', () => {
        const from: Spot = [-9, -20];
        const look = { pitch: 0.15, place: cafe };
        expect(seen(from, Math.PI * 0.98, look)).toContain('dusk');
    });

    it('greets you in the morning, and is out of sight elsewhere', () => {
        const { x, z, yaw } = alley.spawn;
        expect(seen([x, z], yaw)).toEqual(['morning']);
    });
});

/** The places the server gives who comes without the scene: AlleyWalkPolicy.WELL. */
describe('the well', () => {
    const seats: Spot[] = [
        [-10.35, -51.1],
        [-9.65, -51.1],
    ];
    const around = Array.from({ length: 10 }, (_, index): Spot => {
        const turn = (2 * Math.PI * index) / 10;
        return [-14.3 + 1.9 * Math.cos(turn), -46.2 + 1.9 * Math.sin(turn)];
    });

    it('has a bench where the server seats people', () => {
        for (const [x, z] of seats)
            expect(
                alley.uses.some(
                    (use) =>
                        use.kind === 'seat' &&
                        Math.hypot(use.x - x, use.z - z) < 0.01,
                ),
            ).toBe(true);
    });

    it('leaves room around it for the others', () => {
        for (const [x, z] of around)
            expect(collide(alley, x, z)).toEqual([x, z]);
    });
});
