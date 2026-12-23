import { CircleGeometry, SphereGeometry } from 'three';
import { newId } from '../engine/batch';
import type { Box, Use } from '../engine/walk';
import type { World } from '../engine/world';
import { C, createDraw } from './draw';
import type { Part } from '.';

/** High enough for the camera behind a walker to pass under a balcony. */
const GROUND = 3;
const FLOOR = 1.95;
const ROOF = 0.6;
const BALCONY = 0.75;

type Shop = 'banhMi' | 'books' | 'cafe' | 'florist';
/** Light on the ground: how far out its middle is, how far it reaches from there, how high the ground is. */
type Light = readonly [z: number, reach: number, y: number];

/** What a shop this wide puts in your way, who has a spot there, and where its light falls. */
const shops: Record<
    Shop,
    (w: number) => { goods: Box[]; uses?: Use[]; lights: Light[] }
> = {
    banhMi: (w) => ({
        goods: [[w * -0.23, w * 0.43, 0, 0.91, 0.9]],
        uses: [{ kind: 'stand', name: 'coBa', x: -w * 0.36, z: 0.85, face: 0 }],
        lights: [[1, 1.1, 0.02]],
    }),
    books: (w) => ({
        goods: [[w * 0.02 - 0.39, w * 0.33 + 0.39, 0, 1.1, 0.6]],
        uses: [
            { kind: 'stand', name: 'maggie', x: -w * 0.27, z: 0.7, face: 0 },
        ],
        // On its own step, then on over the road
        lights: [
            [0.5, 0.5, 0.15],
            [1, 1.1, 0.02],
        ],
    }),
    cafe: (w) => ({
        goods: [[w * -0.43, w * 0.13, 0, 0.29, 0.6]],
        uses: [
            { kind: 'door', to: 'cafe', x: w * 0.28, z: 0.45, face: Math.PI },
        ],
        lights: [[1.1, 1.1, 0.15]],
    }),
    florist: (w) => ({
        goods: [[w * -0.4, w * 0.4, 0, 0.95, 0.9]],
        lights: [[1.2, 1.1, 0.02]],
    }),
};

type Front = 'shutter' | 'doors' | 'window' | 'grille' | 'radio';

/** The ground floor of a home. Nothing reaches further than you may look or walk through: 0.25. */
function drawFront(
    front: Front,
    w: number,
    { wall, trim }: { wall: string; trim: string },
    world: World,
    { windowAt, plant }: ReturnType<typeof createDraw>,
) {
    const { inked, glow, ticks, random } = world;
    const door = (x: number) => {
        inked.box(0.8, 2, 0.07, trim, x, 0, 0.03);
        inked.box(0.5, 0.7, 0.04, C.glass, x, 1.1, 0.07);
    };
    const bars = (x0: number, x1: number, y: number, h: number, n: number) => {
        const id = newId();
        for (let i = 0; i <= n; i++)
            inked.box(
                0.03,
                h,
                0.03,
                front === 'grille' ? trim : C.ink,
                x0 + ((x1 - x0) * i) / n,
                y,
                0.13,
                { id },
            );
    };
    if (front === 'shutter') {
        inked.box(w * 0.8, 1.85, 0.06, C.sage, 0, 0, 0.02);
        for (let i = 1; i < 10; i++)
            ticks.box(w * 0.78, 0.018, 0.01, C.ink, 0, i * 0.185, 0.056);
        inked.box(w * 0.84, 0.25, 0.16, C.steel, 0, 1.85, 0.08);
    }
    if (front === 'doors') {
        inked.box(w * 0.5, 0.12, 0.25, C.pave, 0, 0, 0.125);
        inked.box(1.3, 1.98, 0.08, C.wood, 0, 0.12, 0.02);
        for (const side of [-1, 1]) {
            inked.box(0.54, 1.8, 0.05, trim, side * 0.3, 0.14, 0.06);
            for (const y of [0.3, 1.05])
                inked.box(0.36, 0.6, 0.03, wall, side * 0.3, y, 0.09);
        }
    }
    if (front === 'window') {
        windowAt(w * 0.2, 0.95, 0, 1, 1.05, undefined, random() > 0.4);
        bars(w * 0.2 - 0.42, w * 0.2 + 0.42, 0.95, 1.05, 6);
        door(-w * 0.28);
    }
    if (front === 'grille') {
        inked.box(w * 0.78, 2.1, 0.04, C.glass, 0, 0, 0.01);
        for (const y of [0.05, 1, 1.98])
            inked.box(w * 0.78, 0.06, 0.05, trim, 0, y, 0.1);
        bars(w * -0.38, w * 0.38, 0.05, 2, 14);
    }
    if (front === 'radio') {
        const x = w * 0.18;
        windowAt(x, 0.95, 0, 1.3, 1.05, undefined, true);
        for (const side of [-1, 1])
            inked.box(0.26, 1.05, 0.03, C.rose, x + side * 0.51, 0.95, 0.11);
        inked.box(1.6, 0.06, 0.2, C.wood, x, 0.88, 0.1);
        inked.box(0.44, 0.27, 0.12, C.pink, x - 0.08, 0.94, 0.12);
        inked.cyl(0.08, 0.08, 0.02, C.cream, x - 0.18, 1.06, 0.18, {
            rot: [Math.PI / 2, 0, 0],
        });
        glow.box(0.16, 0.08, 0.02, C.glassLit, x + 0.04, 1.08, 0.18);
        inked.tube(
            [
                [x + 0.1, 1.2, 0.14],
                [x + 0.18, 1.4, 0.14],
                [x + 0.27, 1.6, 0.14],
            ],
            0.012,
            C.ink,
        );
        plant(x + 0.42, 0.94, 0.1, 0.45, C.sun);
        door(-w * 0.28);
    }
    // Bars would poke through a roof, and nobody would see the radio under one.
    if (front !== 'grille' && front !== 'radio' && random() > 0.5)
        inked.box(w * 0.78, 0.05, 0.58, trim, 0, 1.85, 0.29, {
            rot: [0.2, 0, 0],
        });
}

type HouseOptions = {
    w: number;
    d?: number;
    /** Above the ground floor. */
    floors: number;
    wall?: string;
    shop?: Shop;
    balcony?: boolean;
    /** The ground floor of a house that is not a shop. */
    front?: Front;
    /** Side walls in plain sight get windows: 1 is right, seen from inside. */
    sides?: readonly (-1 | 1)[];
};

/** Stands behind its spot: `at` is the middle of the front, on the ground. */
export function house({
    w,
    d = 2.6,
    floors,
    wall = C.butter,
    shop,
    balcony = floors > 0,
    front = 'doors',
    sides = [],
}: HouseOptions): Part {
    const eaves = GROUND + floors * FLOOR;
    const ledge = w - 0.24;
    const { goods = [], uses, lights = [] } = shop ? shops[shop](w) : {};
    return {
        draw(world) {
            const { inked, glow, pools, random } = world;
            const draw = createDraw(world, {
                ground: GROUND,
                boards: 'wall',
                fewFacets: true,
            });
            const pick = <T>(list: readonly T[]) =>
                list[Math.floor(random(0, list.length))];
            const shine = (x: number, w: number, [z, reach, y]: Light) =>
                pools.add(new CircleGeometry(1, 32), C.glassLit, {
                    pos: [x, y, z],
                    rot: [-Math.PI / 2, 0, 0],
                    scale: [w, reach, 1],
                });
            const trim = pick([C.teal, C.pink, C.blue, C.leafDark, C.wood]);
            draw.house({
                w,
                d,
                floors,
                wall,
                trim,
                sides,
                balcony,
                flower: pick([C.pink, C.sun, C.blush, C.red]),
                shutter: pick([C.teal, C.cream, C.pink, C.leafDark, undefined]),
                roof: pick(['gable', 'flat']),
                shop: shop
                    ? draw.shops[shop]
                    : () => drawFront(front, w, { wall, trim }, world, draw),
            });
            for (const light of lights) shine(0, w * 0.5, light);
            if (shop) return;
            const lamp = w * 0.44;
            inked.box(0.05, 0.05, 0.2, C.ink, lamp, 1.94, 0.1);
            glow.add(new SphereGeometry(0.09, 10, 8), C.glassLit, {
                pos: [lamp, 1.86, 0.18],
            });
            shine(lamp, 1.1, [0.7, 0.9, 0.02]);
        },
        boxes: [
            [-w / 2, w / 2, -d, 0, eaves + ROOF],
            ...goods,
            ...(balcony
                ? ([
                      [
                          -ledge / 2,
                          ledge / 2,
                          0,
                          BALCONY,
                          GROUND + 0.85,
                          GROUND,
                      ],
                  ] as const)
                : []),
        ],
        uses,
    };
}
