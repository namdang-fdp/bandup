import * as THREE from 'three';
import { Batch, createRandom, movePoints, newId, setId, warp } from './batch';
import { C } from './palette';
import { signTexture } from './sign';

export type WorldGeometry = {
    /** Solid things with ink outlines. */
    inked: THREE.BufferGeometry;
    /** Outlined too, and lit after dark. */
    glow: THREE.BufferGeometry;
    /** Paint and pen strokes, colour only. */
    ticks: THREE.BufferGeometry;
    /** Light on the ground after dark, colour only. */
    pools: THREE.BufferGeometry;
    signs: { geometry: THREE.BufferGeometry; map: THREE.Texture }[];
};

type SignLook = {
    background?: string;
    color?: string;
    rot?: [x: number, y: number, z: number];
};

/** Tools for building one place. The same seed always builds the same place. */
export function createWorld(seed: number, family: string) {
    const random = createRandom(seed);
    const inked = new Batch(random);
    // One stack: `at` on any of them moves them all.
    const glow = new Batch(random, { stack: inked.stack });
    const ticks = new Batch(random, { stack: inked.stack });
    const pools = new Batch(random, { stack: inked.stack });
    const signs: WorldGeometry['signs'] = [];

    return {
        random,
        inked,
        glow,
        ticks,
        pools,
        sign(
            text: string,
            w: number,
            h: number,
            x: number,
            y: number,
            z: number,
            {
                background = C.cream,
                color = C.ink,
                rot = [0, 0, 0],
            }: SignLook = {},
        ) {
            const geometry = new THREE.PlaneGeometry(w, h, 6, 1).applyMatrix4(
                inked.stack
                    .at(-1)!
                    .clone()
                    .multiply(
                        new THREE.Matrix4()
                            .makeRotationFromEuler(new THREE.Euler(...rot))
                            .setPosition(x, y, z),
                    ),
            );
            // Signs follow the same bend as the walls behind them.
            movePoints(geometry, warp);
            setId(geometry, newId());
            signs.push({
                geometry,
                map: signTexture(text, w / h, family, background, color),
            });
        },
        finish: (): WorldGeometry => ({
            inked: inked.build(),
            glow: glow.build(),
            ticks: ticks.build(),
            pools: pools.build(),
            signs,
        }),
    };
}

export type World = ReturnType<typeof createWorld>;
