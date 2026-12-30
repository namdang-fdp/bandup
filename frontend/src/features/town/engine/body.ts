import * as THREE from 'three';
import { Batch, createRandom, newId } from './batch';
import { C } from './palette';

export const HIP = 0.4;
export const SHOULDER = 0.8;

export type Look = {
    top: string;
    collar: string;
    legs: string;
    shoes: string;
    skin: string;
    hair: string;
    skirt?: string;
    bag?: boolean;
    /** Instead of a bun, with a pencil in them. */
    curls?: boolean;
    /** No bun either. */
    short?: boolean;
    /** Around the neck, like people on holiday. */
    camera?: boolean;
    glasses?: boolean;
    book?: boolean;
    /** Fewer facets on small round things. */
    plain?: boolean;
    /** Even fewer, on everything: there may be eleven of them. */
    few?: boolean;
};

export const YOU: Look = {
    top: C.pink,
    collar: C.blush,
    legs: C.blue,
    shoes: C.paper,
    skin: C.skin,
    hair: C.ink,
    bag: true,
};

export const MAGGIE: Look = {
    top: C.leafDark,
    collar: C.cream,
    legs: C.ink,
    shoes: C.wood,
    skin: '#f7d3bb',
    hair: '#e9e2ee',
    skirt: C.sun,
    curls: true,
    glasses: true,
    book: true,
    plain: true,
};

export const TOM: Look = {
    top: C.blue,
    collar: C.cream,
    legs: '#c8ab84',
    shoes: C.pink,
    skin: '#f6cdb2',
    hair: '#c9803f',
    bag: true,
    short: true,
    camera: true,
    plain: true,
};

/** The others in the alley. Six are enough to tell twelve people apart by, with their names. */
export const COMPANY: readonly Look[] = [
    { top: C.teal, legs: C.ink, shoes: C.paper, hair: C.wood },
    { top: C.sun, legs: C.blue, shoes: C.pink, hair: C.ink, short: true },
    { top: C.leaf, legs: C.soil, shoes: C.cream, hair: C.ink },
    { top: C.clay, legs: C.ink, shoes: C.paper, hair: C.soil, short: true },
    { top: C.blue, legs: C.butter, shoes: C.clay, hair: C.ink },
    { top: C.cream, legs: C.leafDark, shoes: C.ink, hair: C.wood, short: true },
].map((look) => ({ ...look, collar: C.blush, skin: C.skin, few: true }));

/** The same one for everybody who looks at them. */
export function lookOf(id: string) {
    let sum = 0;
    for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;
    return sum % COMPANY.length;
}

/** From the ears round the back to the crown: where each curl is, and how big. */
const CURLS = [
    [-0.24, 0.27, 0.02, 0.12],
    [0.24, 0.27, 0.02, 0.12],
    [-0.16, 0.43, 0.06, 0.13],
    [0.16, 0.43, 0.06, 0.13],
    [0, 0.48, 0.04, 0.14],
    [-0.2, 0.14, -0.14, 0.13],
    [0.2, 0.14, -0.14, 0.13],
    [0, 0.12, -0.2, 0.14],
    [0, 0.36, -0.2, 0.16],
];

/** Somebody's body in the parts that move, each around its own joint. */
export function buildBody(look: Look = YOU) {
    const random = createRandom(1);
    const part = (build: (batch: Batch) => void) => {
        const batch = new Batch(random, { bend: false });
        build(batch);
        return batch.build();
    };
    const { few } = look;
    const ball = (r: number) => {
        if (few)
            return r > 0.2
                ? new THREE.SphereGeometry(r, 16, 11)
                : new THREE.SphereGeometry(r, 6, r > 0.1 ? 6 : 4);
        if (!look.plain || r > 0.2) return new THREE.SphereGeometry(r, 20, 14);
        return r > 0.1
            ? new THREE.SphereGeometry(r, 14, 10)
            : new THREE.SphereGeometry(r, 8, 6);
    };
    const limb = (r: number) =>
        new THREE.CapsuleGeometry(r, 0.2, few ? 2 : 4, few ? 8 : 10);

    return {
        torso: part((b) => {
            b.cyl(0.15, 0.22, 0.42, look.top, 0, 0.4, 0, { sides: 16 });
            b.cyl(0.1, 0.16, 0.08, look.collar, 0, 0.8, 0, { sides: 16 });
            if (look.skirt) b.cyl(0.21, 0.31, 0.34, look.skirt, 0, 0.14, 0);
            if (look.bag) {
                b.box(0.3, 0.34, 0.16, C.sun, 0, 0.45, -0.22);
                b.box(0.2, 0.14, 0.06, C.clay, 0, 0.48, -0.32);
            }
            if (look.camera) {
                b.box(0.17, 0.11, 0.07, C.ink, 0, 0.54, 0.21);
                b.cyl(0.04, 0.04, 0.06, C.paper, 0, 0.565, 0.265, {
                    rot: [Math.PI / 2, 0, 0],
                    sides: 10,
                });
            }
        }),
        head: part((b) => {
            const face = newId();
            b.add(ball(0.25), look.skin, { pos: [0, 0.2, 0], id: face });
            for (const side of [-1, 1]) {
                b.add(ball(0.05), look.skin, {
                    pos: [side * 0.25, 0.17, 0],
                    id: face,
                });
                b.add(ball(0.027), C.ink, {
                    pos: [side * 0.09, 0.19, 0.232],
                    scale: [0.8, 1.4, 0.5],
                });
                b.add(ball(0.036), C.blush, {
                    pos: [side * 0.155, 0.12, 0.196],
                    scale: [1, 0.6, 0.4],
                    id: face,
                });
                if (look.glasses)
                    b.add(
                        new THREE.TorusGeometry(0.068, 0.009, 4, 14),
                        C.pink,
                        {
                            pos: [side * 0.09, 0.19, 0.25],
                            rot: [0, side * 0.3, 0],
                        },
                    );
            }
            if (look.glasses) b.box(0.05, 0.014, 0.014, C.pink, 0, 0.19, 0.262);
            const hair = newId();
            b.add(
                new THREE.SphereGeometry(
                    0.285,
                    few ? 16 : 22,
                    few ? 9 : 14,
                    0,
                    Math.PI * 2,
                    0,
                    Math.PI * 0.52,
                ),
                look.hair,
                { pos: [0, 0.215, -0.025], rot: [-0.42, 0, 0], id: hair },
            );
            if (look.curls) {
                for (const [x, y, z, r] of CURLS)
                    b.blob(r, look.hair, x, y, z, { facets: 1 });
                b.cyl(0.012, 0.012, 0.3, C.pink, 0.2, 0.42, -0.06, {
                    rot: [0, 0, -0.9],
                    sides: 6,
                });
            } else if (!look.short)
                b.add(ball(0.11), look.hair, { pos: [0, 0.5, -0.1], id: hair });
        }),
        leg: part((b) => {
            b.add(limb(0.075), look.legs, { pos: [0, -0.17, 0] });
            b.box(0.14, 0.09, 0.24, look.shoes, 0, -HIP, 0.04);
        }),
        arm: part((b) => {
            b.add(limb(0.058), look.top, { pos: [0, -0.13, 0] });
            b.add(ball(0.06), look.skin, { pos: [0, -0.3, 0] });
        }),
        /** Held in a hand, so it turns around the shoulder. Empty for who has none. */
        book: part((b) => {
            if (!look.book) return;
            b.box(0.2, 0.05, 0.26, '#d6455d', 0, -0.34, 0.08);
            // Sticks out a little: level with the cover the two would flicker.
            b.box(0.18, 0.03, 0.24, C.paper, 0.015, -0.325, 0.085);
        }),
    };
}
