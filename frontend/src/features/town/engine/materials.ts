import * as THREE from 'three';
import { C } from './palette';
import type { MoodLight } from './sky';

/** How brightly a lamp shines. */
const LAMP = 0.85;

export function createMaterials() {
    // Two tones only: lit or shaded, nothing between.
    const ramp = new THREE.DataTexture(
        new Uint8Array([0, 0, 0, 0, 0, 255, 255, 255, 255, 255]),
        10,
        1,
        THREE.RedFormat,
    );
    ramp.needsUpdate = true;
    const lit = { vertexColors: true, gradientMap: ramp };
    const all = {
        toon: new THREE.MeshToonMaterial(lit),
        /** Windows and lamps; the sky turns them on. */
        glow: new THREE.MeshToonMaterial({
            ...lit,
            emissive: '#ffd27a',
            emissiveIntensity: 0,
        }),
        /** Lamps in a room, always on. */
        lamp: new THREE.MeshToonMaterial({
            ...lit,
            emissive: '#ffd27a',
            emissiveIntensity: LAMP,
        }),
        /** Not to be seen, but it still throws a shadow. */
        ghost: new THREE.MeshBasicMaterial({
            colorWrite: false,
            depthWrite: false,
        }),
        /** The colour of ink, so outlines on it do not show. */
        dark: new THREE.MeshBasicMaterial({ color: C.ink }),
        /** Paint and pen strokes, which take no shade. */
        flat: new THREE.MeshBasicMaterial({ vertexColors: true }),
        /** Light on the ground under windows and lamps. */
        pool: new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            visible: false,
        }),
        star: new THREE.PointsMaterial({
            color: '#fff4e6',
            size: 3,
            sizeAttenuation: false,
            transparent: true,
            opacity: 0,
            depthWrite: false,
        }),
    };
    return {
        ...all,
        ramp,
        /** Moves everything lit by the sky towards `to`; `k` goes from 0 to 1. */
        follow(to: MoodLight, k: number) {
            const { flat, glow, pool, star } = all;
            flat.color.lerp(new THREE.Color(to.paint), k);
            glow.emissiveIntensity = THREE.MathUtils.lerp(
                glow.emissiveIntensity,
                to.lamp * LAMP,
                k,
            );
            pool.opacity = THREE.MathUtils.lerp(pool.opacity, to.lamp * 0.3, k);
            pool.visible = pool.opacity > 0.01;
            star.opacity = THREE.MathUtils.lerp(star.opacity, to.stars, k);
        },
        dispose() {
            ramp.dispose();
            Object.values(all).forEach((material) => material.dispose());
        },
    };
}

export type Materials = ReturnType<typeof createMaterials>;
