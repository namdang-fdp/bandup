import * as THREE from 'three';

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
        dispose() {
            ramp.dispose();
            Object.values(all).forEach((material) => material.dispose());
        },
    };
}

export type Materials = ReturnType<typeof createMaterials>;
