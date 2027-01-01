/** Light that you can see in the dust, from a lamp up there to a round spot on the floor. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    DoubleSide,
    MeshBasicMaterial,
    type Mesh,
} from 'three';
import type { StreetState } from '../../engine/state';
import type { BossRun } from '../engine/run';

const SIDES = 28;
/** From one point to a circle around 0. */
function cone([x, y, z]: readonly [number, number, number], r: number) {
    const at = new Float32Array(SIDES * 9);
    for (let i = 0; i < SIDES; i++) {
        const [a, b] = [i, i + 1].map((n) => (n / SIDES) * Math.PI * 2);
        at.set(
            [
                x,
                y,
                z,
                Math.sin(a) * r,
                0,
                Math.cos(a) * r,
                Math.sin(b) * r,
                0,
                Math.cos(b) * r,
            ],
            i * 9,
        );
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(at, 3));
    return shape;
}

export function Beam({
    street,
    from,
    r,
    y,
    color = '#ffe08a',
    power,
    on,
}: {
    street: StreetState<BossRun>;
    from: readonly [number, number, number];
    r: number;
    y: number;
    color?: string;
    power: number;
    on?: () => boolean;
}) {
    const mesh = useRef<Mesh>(null);
    const [shape] = useState(() => cone(from, r));
    const [material] = useState(
        () =>
            new MeshBasicMaterial({
                color,
                transparent: true,
                opacity: power,
                depthWrite: false,
                side: DoubleSide,
                blending: AdditiveBlending,
            }),
    );
    useEffect(
        () =>
            street.onDispose(() => {
                shape.dispose();
                material.dispose();
            }),
        [street, shape, material],
    );
    useFrame(() => {
        if (mesh.current && on) mesh.current.visible = on();
    });
    return (
        <mesh
            ref={mesh}
            geometry={shape}
            material={material}
            position-y={y}
            layers={1}
            frustumCulled={false}
        />
    );
}
