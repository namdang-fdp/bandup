import * as THREE from 'three';
import {
    mergeGeometries,
    mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js';

export type Random = (min?: number, max?: number) => number;
type Vec = readonly [x: number, y: number, z: number];
type Part = { pos?: Vec; rot?: Vec; scale?: Vec; id?: number };
type Shape = Omit<Part, 'pos'> & { sides?: number };

/** Mulberry32: neighbouring seeds give unrelated numbers. */
export function createRandom(seed: number): Random {
    let state = seed;
    return (min = 0, max = 1) => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return min + (((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (max - min);
    };
}

let lastId = 0;
/**
 * Ink runs wherever two neighbours have different ids.
 * shortcut: never reused, and the ink pass can tell 4 million apart; a page would have to be entered hundreds of times.
 */
export const newId = () => ++lastId;

/** One slow bend over the whole street, so nothing is ruler-straight but touching parts stay together. */
export function warp(v: THREE.Vector3) {
    const { x, y, z } = v;
    v.x += 0.07 * Math.sin(y * 0.9 + z * 0.5) + 0.03 * Math.sin(y * 2.3 + x);
    v.y += 0.045 * Math.sin(x * 0.8 + z * 0.7) * Math.min(1, y);
    v.z += 0.06 * Math.sin(y * 0.8 + x * 0.6);
    return v;
}

export function movePoints(
    geometry: THREE.BufferGeometry,
    move: (point: THREE.Vector3) => THREE.Vector3,
) {
    const points = geometry.getAttribute('position');
    const v = new THREE.Vector3();
    for (let i = 0; i < points.count; i++) {
        move(v.fromBufferAttribute(points, i));
        points.setXYZ(i, v.x, v.y, v.z);
    }
}

export function setId(geometry: THREE.BufferGeometry, id: number) {
    const { count } = geometry.getAttribute('position');
    geometry.setAttribute(
        'partId',
        new THREE.BufferAttribute(new Float32Array(count).fill(id), 1),
    );
}

/** Every part goes into one merged mesh, so a street costs a couple of draw calls. */
export class Batch {
    readonly stack: THREE.Matrix4[];
    private readonly bend: boolean;
    private readonly parts: THREE.BufferGeometry[] = [];

    constructor(
        private readonly random: Random,
        {
            bend = true,
            stack = [new THREE.Matrix4()],
        }: { bend?: boolean; stack?: THREE.Matrix4[] } = {},
    ) {
        this.bend = bend;
        this.stack = stack;
    }

    at(x: number, y: number, z: number, turn: number, build: () => void) {
        const move = new THREE.Matrix4()
            .makeRotationY(turn)
            .setPosition(x, y, z);
        this.stack.push(this.stack.at(-1)!.clone().multiply(move));
        build();
        this.stack.pop();
    }

    add(
        geometry: THREE.BufferGeometry,
        color: string,
        {
            pos = [0, 0, 0],
            rot = [0, 0, 0],
            scale = [1, 1, 1],
            id = newId(),
        }: Part = {},
    ) {
        const part = geometry.index ? geometry.toNonIndexed() : geometry;
        part.deleteAttribute('uv');
        part.applyMatrix4(
            new THREE.Matrix4().compose(
                new THREE.Vector3(...pos),
                new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
                new THREE.Vector3(...scale),
            ),
        );
        part.applyMatrix4(this.stack.at(-1)!);
        if (this.bend) movePoints(part, warp);
        const { count } = part.getAttribute('position');
        const paint = new THREE.Color(color);
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) paint.toArray(colors, i * 3);
        part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        setId(part, id);
        this.parts.push(part);
        return id;
    }

    /** `y` is the bottom of a box or a cylinder. */
    box(
        w: number,
        h: number,
        d: number,
        color: string,
        x: number,
        y: number,
        z: number,
        shape: Shape = {},
    ) {
        // Long sides need points in the middle to follow the bend.
        const cuts = (size: number) => Math.max(1, Math.round(size / 1.2));
        return this.add(
            new THREE.BoxGeometry(w, h, d, cuts(w), cuts(h), cuts(d)),
            color,
            { ...shape, pos: [x, y + h / 2, z] },
        );
    }

    cyl(
        top: number,
        bottom: number,
        h: number,
        color: string,
        x: number,
        y: number,
        z: number,
        { sides = 14, ...shape }: Shape = {},
    ) {
        return this.add(
            new THREE.CylinderGeometry(top, bottom, h, sides),
            color,
            { ...shape, pos: [x, y + h / 2, z] },
        );
    }

    /** A lumpy ball, for leaves and anything soft. `y` is its middle. */
    blob(
        r: number,
        color: string,
        x: number,
        y: number,
        z: number,
        {
            facets = r > 0.5 ? 6 : 3,
            ...shape
        }: Shape & { facets?: number } = {},
    ) {
        const ball = mergeVertices(
            new THREE.IcosahedronGeometry(r, facets)
                .deleteAttribute('uv')
                .deleteAttribute('normal'),
        );
        const k = this.random(0, 50);
        movePoints(ball, (v) => {
            const [nx, ny, nz] = [v.x / r, v.y / r, v.z / r];
            const bump =
                Math.sin(nx * 5 + k) *
                Math.sin(ny * 5 + k * 2) *
                Math.sin(nz * 5 + k * 3);
            return v.multiplyScalar(1 + 0.16 * bump);
        });
        ball.computeVertexNormals();
        return this.add(ball, color, { ...shape, pos: [x, y, z] });
    }

    tube(points: Vec[], r: number, color: string, part: Part = {}) {
        const curve = new THREE.CatmullRomCurve3(
            points.map((point) => new THREE.Vector3(...point)),
        );
        return this.add(new THREE.TubeGeometry(curve, 20, r, 6), color, part);
    }

    build() {
        return this.parts.length
            ? mergeGeometries(this.parts)
            : new THREE.BufferGeometry();
    }
}
