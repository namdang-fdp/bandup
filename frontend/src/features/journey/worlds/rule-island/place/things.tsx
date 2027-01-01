/** Things that move in more than one chapter of the island. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    ConeGeometry,
    RingGeometry,
    SphereGeometry,
    TorusGeometry,
    type BufferGeometry,
    type Group,
    type MeshBasicMaterial,
    type Mesh,
} from 'three';
import type { Batch } from '@/features/town/engine/batch';
import type { Point } from '../../../street/chapter';
import { make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { VIEW } from '../../../street/engine/view';

/** A mesh that is made once and thrown away with the street. */
export function useMade(
    street: StreetState,
    build: (batch: Batch) => void,
): BufferGeometry {
    const [geometry] = useState(() => make(build));
    useEffect(
        () => street.onDispose(() => geometry.dispose()),
        [street, geometry],
    );
    return geometry;
}

const INK = '#351d2d';
export const drawUmbrella = (b: Batch, color = '#e0485a', open = true) => {
    b.cyl(0.02, 0.02, 0.95, INK, 0, 0, 0, { sides: 6 });
    if (open) {
        b.add(new ConeGeometry(0.78, 0.34, 10), color, { pos: [0, 1.06, 0] });
        b.add(new SphereGeometry(0.04, 8, 6), '#fbd452', { pos: [0, 1.25, 0] });
    } else
        b.add(new ConeGeometry(0.11, 0.8, 8), color, {
            pos: [0, 0.6, 0],
            rot: [Math.PI, 0, 0],
        });
    b.add(new TorusGeometry(0.07, 0.02, 5, 10, Math.PI), '#b87a52', {
        pos: [-0.07, 0, 0],
        rot: [Math.PI, 0, 0],
    });
};

export const drawBell = (b: Batch, color = '#f0b93f') => {
    b.add(
        new SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        color,
        { pos: [0, -0.42, 0] },
    );
    b.cyl(0.3, 0.42, 0.28, color, 0, -0.7, 0, { sides: 16 });
    b.cyl(0.46, 0.46, 0.06, '#d99a1f', 0, -0.72, 0, { sides: 16 });
    b.add(new SphereGeometry(0.09, 10, 7), INK, { pos: [0, -0.78, 0] });
    b.cyl(0.04, 0.04, 0.14, INK, 0, -0.14, 0, { sides: 6 });
};

const WAVES = 3;
/** Rings that come out of something which makes a sound. */
export function Waves({
    street,
    at,
    color = '#ffffff',
    size = 1.1,
}: {
    street: StreetState;
    /** Nothing while it is quiet. */
    at: () => Point | undefined;
    color?: string;
    size?: number;
}) {
    const all = useRef<Group>(null);
    const waves = useRef<(Mesh | null)[]>([]);
    const [shape] = useState(() => new RingGeometry(0.86, 1, 40));
    useEffect(() => street.onDispose(() => shape.dispose()), [street, shape]);
    useFrame(({ clock }) => {
        const spot = at();
        if (!all.current) return;
        all.current.visible = !!spot;
        if (!spot) return;
        all.current.position.set(spot.x, spot.y, spot.z);
        waves.current.forEach((wave, i) => {
            if (!wave) return;
            const k = street.calm
                ? (i + 1) / WAVES
                : (clock.elapsedTime * 0.8 + i / WAVES) % 1;
            wave.scale.setScalar(Math.max(0.01, k * size));
            (wave.material as MeshBasicMaterial).opacity = street.calm
                ? 0.5
                : 1 - k;
        });
    });
    return (
        <group
            ref={all}
            visible={false}
            rotation={[-VIEW.pitch, VIEW.yaw, 0, 'YXZ']}
        >
            {Array.from({ length: WAVES }, (_, i) => (
                <mesh
                    key={i}
                    ref={(mesh) => {
                        waves.current[i] = mesh;
                    }}
                    geometry={shape}
                    layers={1}
                >
                    <meshBasicMaterial
                        color={color}
                        transparent
                        depthWrite={false}
                    />
                </mesh>
            ))}
        </group>
    );
}

/** A leaf that turns around its left edge. */
export function Leaf({
    street,
    at,
    w,
    h,
    color,
    open,
    way = 1,
}: {
    street: StreetState;
    at: { x: number; z: number };
    w: number;
    h: number;
    color: string;
    open: () => boolean;
    way?: number;
}) {
    const leaf = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        b.box(w, h, 0.08, color, w / 2, 0, 0);
        b.box(w - 0.3, h * 0.36, 0.1, '#fff4e6', w / 2, h * 0.5, 0);
        b.add(new SphereGeometry(0.05, 8, 6), '#fbd452', {
            pos: [w - 0.14, h * 0.42, 0.08],
        });
    });
    useFrame((_, dt) => {
        if (!leaf.current) return;
        const wanted = open() ? 1.75 * way : 0;
        leaf.current.rotation.y +=
            (wanted - leaf.current.rotation.y) *
            (street.calm ? 1 : Math.min(1, dt * 4));
    });
    return (
        <group ref={leaf} position={[at.x - w / 2, 0, at.z]}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}
