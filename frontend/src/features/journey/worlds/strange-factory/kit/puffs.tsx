/** Steam, water and dust: soft balls that fly from one point to another and fade. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { MeshToonMaterial, SphereGeometry, type Mesh } from 'three';
import type { Point } from '../../../street/chapter';
import type { StreetState } from '../../../street/engine/state';

const MANY = 14;
export type Jet = { from: Point; to: Point; wide?: number; size?: number };

export function Puffs({
    street,
    jet,
    color = '#f6f0ff',
}: {
    street: StreetState;
    /** Read in every frame. Nothing: no steam. */
    jet: () => Jet | undefined;
    color?: string;
}) {
    const all = useRef<(Mesh | null)[]>([]);
    const [own] = useState(() => ({
        ball: new SphereGeometry(0.16, 10, 8),
        paint: new MeshToonMaterial({
            color,
            gradientMap: street.materials.ramp,
            transparent: true,
            opacity: 0.85,
            emissive: color,
            emissiveIntensity: 0.25,
        }),
    }));
    useEffect(
        () =>
            street.onDispose(() => {
                own.ball.dispose();
                own.paint.dispose();
            }),
        [street, own],
    );
    useFrame(({ clock }) => {
        const now = jet();
        all.current.forEach((mesh, i) => {
            if (!mesh) return;
            mesh.visible = !!now;
            if (!now) return;
            const { from, to, wide = 0.35, size = 1 } = now;
            const time = street.calm ? 0.3 : clock.elapsedTime * 1.5;
            const k = (time + i / MANY) % 1;
            const side = Math.sin(i * 2.4) * wide * k;
            const up = Math.cos(i * 1.7) * wide * k;
            mesh.position.set(
                from.x + (to.x - from.x) * k + side,
                from.y + (to.y - from.y) * k + up,
                from.z + (to.z - from.z) * k + side * 0.5,
            );
            mesh.scale.setScalar(
                size * (0.4 + k * 1.5) * (k > 0.8 ? (1 - k) * 5 : 1),
            );
        });
    });
    return Array.from({ length: MANY }, (_, i) => (
        <mesh
            key={i}
            ref={(mesh) => {
                all.current[i] = mesh;
            }}
            geometry={own.ball}
            material={own.paint}
            layers={1}
            visible={false}
        />
    ));
}
