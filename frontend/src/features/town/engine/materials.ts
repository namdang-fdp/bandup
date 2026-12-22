import * as THREE from 'three';
import type { MoodLight } from './sky';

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
        /** Paint and pen strokes, which take no shade. */
        flat: new THREE.MeshBasicMaterial({ vertexColors: true }),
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
            const { flat, glow, star } = all;
            flat.color.lerp(new THREE.Color(to.paint), k);
            glow.emissiveIntensity = THREE.MathUtils.lerp(
                glow.emissiveIntensity,
                to.lamp * 0.85,
                k,
            );
            star.opacity = THREE.MathUtils.lerp(star.opacity, to.stars, k);
        },
        dispose() {
            ramp.dispose();
            Object.values(all).forEach((material) => material.dispose());
        },
    };
}

export type Materials = ReturnType<typeof createMaterials>;
