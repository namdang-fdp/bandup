import {
    Color,
    ConeGeometry,
    SphereGeometry,
    type BufferGeometry,
} from 'three';
import { Batch, createRandom, newId } from './batch';
import { C } from './palette';

const FUR = C.clay;
/** Rings around the body, from its nose to its tail. */
const RINGS = 13;
const LENGTH = 0.32;

/** Every other ring over the back in a darker colour: stripes that cost no triangles. */
function stripes(body: BufferGeometry) {
    const { position, color } = body.attributes;
    const dark = new Color(C.wood);
    for (let i = 0; i < position.count; i += 3) {
        const middle = (axis: 'getX' | 'getY') =>
            (position[axis](i) +
                position[axis](i + 1) +
                position[axis](i + 2)) /
            3;
        const along = Math.acos(Math.max(-1, middle('getX') / LENGTH));
        const ring = Math.floor((along / Math.PI) * RINGS);
        if (middle('getY') < 0.2 || ring % 2 || ring < 4) continue;
        for (let k = i; k < i + 3; k++) color.setXYZ(k, dark.r, dark.g, dark.b);
    }
    return body;
}

/** A cat curled up on y = 0, looking towards +x, in the parts that move. */
export function buildCat() {
    const random = createRandom(3);
    const part = (build: (batch: Batch) => void) => {
        const batch = new Batch(random, { bend: false });
        build(batch);
        return batch.build();
    };
    const sides = [-1, 1];
    return {
        body: stripes(
            part((b) => {
                b.add(new SphereGeometry(1, 12, RINGS), FUR, {
                    pos: [0, 0.17, 0],
                    scale: [0.19, LENGTH, 0.23],
                    rot: [0, 0, -Math.PI / 2],
                });
            }),
        ),
        paws: part((b) => {
            b.blob(0.1, C.cream, 0.2, 0.09, 0.12, {
                scale: [1.5, 0.6, 0.8],
                facets: 1,
            });
        }),
        /** Around the neck. */
        head: part((b) => {
            const id = newId();
            b.blob(0.165, FUR, 0, 0, 0, {
                scale: [0.95, 0.9, 1.05],
                facets: 2,
                id,
            });
            for (const side of sides)
                b.add(new ConeGeometry(0.06, 0.13, 4), FUR, {
                    pos: [0.01, 0.155, side * 0.095],
                    rot: [side * 0.2, 0, 0],
                    id,
                });
            b.blob(0.055, C.cream, 0.13, -0.045, 0, {
                scale: [0.8, 0.7, 1.3],
                facets: 1,
            });
            b.box(0.02, 0.022, 0.03, C.pink, 0.175, -0.03, 0);
        }),
        shut: part((b) => {
            for (const side of sides)
                b.box(0.012, 0.014, 0.06, C.ink, 0.163, 0.005, side * 0.065, {
                    rot: [side * 0.25, 0, 0],
                });
        }),
        open: part((b) => {
            for (const side of sides)
                b.add(new SphereGeometry(0.024, 8, 6), C.ink, {
                    pos: [0.155, 0.02, side * 0.065],
                    scale: [0.5, 1.3, 1],
                });
        }),
        tail: part((b) => {
            b.tube(
                [
                    [-0.28, 0.08, 0],
                    [-0.32, 0.07, 0.2],
                    [-0.1, 0.06, 0.29],
                    [0.1, 0.06, 0.27],
                ],
                0.045,
                FUR,
            );
        }),
    };
}
