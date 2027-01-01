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

/** How far the beams of the big roof are from each other, from north to south. */
const ROW = 2.3;
const ROWS = 12;
/**
 * The whole roof of the hall, as low as it is now. Only what is behind Bu is drawn, like in a
 * drawing that is cut open: the camera would see nothing else.
 */
export function HallRoof({
    street,
    height,
    light,
    shakes = () => 0,
}: {
    street: StreetState;
    height: () => number | undefined;
    /** How big the lamps are: 1 is a good lamp. */
    light: () => number;
    shakes?: () => number;
}) {
    const [beam] = useState(() =>
        make((b) => {
            b.box(50, 0.26, 0.24, WOOD, 25, 0, 0);
            for (let x = 1.5; x < 50; x += 3.1)
                b.box(0.18, 0.18, ROW, DARK_WOOD, x, 0.2, -ROW / 2);
        }),
    );
    const [tiles] = useState(() =>
        make((b) => {
            for (let x = 0.6; x < 50; x += 1.2)
                for (let k = 0; k < 3; k++)
                    b.box(
                        1.14,
                        0.1,
                        0.8,
                        (k + Math.round(x)) % 2 ? TILE : TILE_DARK,
                        x,
                        0.4 - k * 0.02,
                        -0.4 - k * 0.72,
                        { rot: [0.1, 0, 0] },
                    );
        }),
    );
    const [lamp] = useState(() =>
        make((b) => {
            b.cyl(0.015, 0.015, 0.3, DARK_WOOD, 0, -0.3, 0);
            b.add(ball(0.3, 14), '#fff0a8', {
                pos: [0, -0.5, 0],
                scale: [1, 0.85, 1],
            });
            b.cyl(0.13, 0.13, 0.07, '#dd4b48', 0, -0.3, 0);
            b.cyl(0.13, 0.13, 0.07, '#dd4b48', 0, -0.77, 0);
        }),
    );
    const rows = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!rows.current) return;
        const y = height();
        rows.current.visible = y !== undefined;
        if (y === undefined) return;
        const shake = street.calm ? 0 : shakes() * 0.06;
        const time = clock.elapsedTime;
        rows.current.position.set(
            Math.sin(time * 41) * shake,
            y + Math.sin(time * 53) * shake,
            0,
        );
        const { z } = street.run.walk.you;
        const size = light();
        rows.current.children.forEach((row) => {
            row.visible = row.position.z < z - 1.7;
            row.children.forEach((child, i) => {
                if (i > 1) child.scale.setScalar(size);
                // A whole roof only far away
                if (i === 1) child.visible = row.position.z < z - 7.5;
            });
        });
    });
    const { cloth, bright } = street.materials;
    return (
        <group ref={rows} visible={false}>
            {Array.from({ length: ROWS }, (_, i) => (
                <group key={i} position-z={-13.2 + i * ROW}>
                    <mesh geometry={beam} material={cloth} />
                    <mesh geometry={tiles} material={cloth} />
                    {Array.from({ length: 8 }, (_, k) => (
                        <mesh
                            key={k}
                            geometry={lamp}
                            material={bright}
                            position-x={3 + k * 6.2 + (i % 2) * 3}
                        />
                    ))}
                </group>
            ))}
        </group>
    );
}
