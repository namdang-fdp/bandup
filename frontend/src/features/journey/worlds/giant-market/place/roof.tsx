import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group } from 'three';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { DARK_WOOD, TILE, TILE_DARK, WOOD } from './parts';

/** Beams with lanterns under them and tiles on them. Only some tiles: you must see through. */
export const buildRoof = (w: number, d: number) =>
    make((b) => {
        for (let x = -w / 2; x <= w / 2 + 0.01; x += 2.5)
            b.box(0.24, 0.3, d, WOOD, x, 0, 0);
        for (let z = -d / 2; z <= d / 2 + 0.01; z += 2.2)
            b.box(w, 0.2, 0.2, DARK_WOOD, 0, 0.3, z);
        for (let x = -w / 2 + 0.6; x < w / 2; x += 1.2)
            for (let z = -d / 2 + 0.5; z < -d / 2 + 2.4; z += 0.95)
                b.box(
                    1.16,
                    0.1,
                    0.92,
                    Math.round(x + z) % 2 ? TILE : TILE_DARK,
                    x,
                    0.5,
                    z,
                    { rot: [0.12, 0, 0] },
                );
        for (let x = -w / 2 + 1.25; x < w / 2; x += 2.5) {
            b.cyl(0.012, 0.012, 0.35, DARK_WOOD, x, -0.3, 0.4);
            b.add(ball(0.2, 12), '#fbd452', {
                pos: [x, -0.46, 0.4],
                scale: [1, 0.8, 1],
            });
        }
    });

/** The roof over `at`, as high as it is now. It shakes while it comes down. */
export function Roof({
    street,
    at: [x, z],
    size: [w, d],
    height,
    shakes = () => 0,
}: {
    street: Pick<StreetState, 'materials' | 'calm'>;
    at: readonly [x: number, z: number];
    size: readonly [w: number, d: number];
    /** Nothing: it is not there. */
    height: () => number | undefined;
    shakes?: () => number;
}) {
    const [roof] = useState(() => buildRoof(w, d));
    const own = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!own.current) return;
        const y = height();
        own.current.visible = y !== undefined;
        const shake = street.calm ? 0 : shakes() * 0.05;
        const time = clock.elapsedTime;
        own.current.position.set(
            x + Math.sin(time * 41) * shake,
            (y ?? 0) + Math.sin(time * 53) * shake,
            z,
        );
    });
    return (
        <group ref={own} visible={false}>
            <mesh geometry={roof} material={street.materials.cloth} />
        </group>
    );
}
