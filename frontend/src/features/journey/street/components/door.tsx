import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { Color, MathUtils, TorusGeometry, type Group } from 'three';
import { ease } from '@/features/town/engine/player';
import { make } from '../engine/models';
import type { StreetState } from '../engine/state';

/** Swings open when `open` says so. `hinge` is the end it turns around. */
export function Door({
    street,
    x,
    z,
    w,
    color,
    along,
    open,
    turn,
    sinks,
}: {
    street: StreetState;
    x: number;
    z: number;
    w: number;
    color: string;
    along: 'x' | 'z';
    open: () => boolean;
    turn: number;
    /** Out of the picture, like a wall that you look over. */
    sinks?: () => boolean;
}) {
    const leaf = useRef<Group>(null);
    const [geometry] = useState(() =>
        make((b) => {
            const dark = `#${new Color(color).multiplyScalar(0.62).getHexString()}`;
            // Planks of two shades in a frame, on iron straps
            const n = Math.round(w / 0.225);
            for (let i = 0; i < n; i++)
                b.box(
                    w / n - 0.012,
                    1.8,
                    0.06,
                    i % 2
                        ? color
                        : `#${new Color(color).multiplyScalar(0.84).getHexString()}`,
                    ((i + 0.5) * w) / n,
                    0.1,
                    0,
                );
            for (const y of [0.08, 1.83]) b.box(w, 0.1, 0.1, dark, w / 2, y, 0);
            for (const x of [0.05, w - 0.05])
                b.box(0.1, 1.85, 0.1, dark, x, 0.08, 0);
            for (const y of [0.42, 1.42]) {
                b.box(w * 0.62, 0.075, 0.03, '#4a3a55', w * 0.31, y, 0.055);
                for (const x of [0.14, 0.34, 0.54])
                    b.cyl(
                        0.018,
                        0.018,
                        0.02,
                        '#c9bdd6',
                        w * x,
                        y + 0.03,
                        0.075,
                        {
                            rot: [Math.PI / 2, 0, 0],
                            sides: 8,
                        },
                    );
            }
            // A ring to knock with, and a slot for letters
            b.cyl(0.06, 0.06, 0.03, '#d99a1f', w * 0.84, 0.92, 0.06, {
                rot: [Math.PI / 2, 0, 0],
            });
            b.add(new TorusGeometry(0.075, 0.016, 6, 18), '#fbd452', {
                pos: [w * 0.84, 0.87, 0.095],
            });
            b.box(0.28, 0.08, 0.03, '#fbd452', w * 0.5, 1.12, 0.045);
            b.box(0.22, 0.025, 0.03, '#351d2d', w * 0.5, 1.145, 0.052);
        }),
    );
    useFrame((_, dt) => {
        if (!leaf.current) return;
        const base = along === 'x' ? 0 : -Math.PI / 2;
        leaf.current.rotation.y = MathUtils.lerp(
            leaf.current.rotation.y,
            base + (open() ? turn : 0),
            ease(9, dt),
        );
        leaf.current.scale.y = MathUtils.lerp(
            leaf.current.scale.y,
            sinks?.() ? 0.12 : 1,
            ease(9, dt),
        );
    });
    return (
        <group ref={leaf} position={[x, 0, z]}>
            <mesh geometry={geometry} material={street.materials.toon} />
        </group>
    );
}
