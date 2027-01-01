/** Mr. Noise's machine: drums, horns, pots and pans up to the sky, and he in the middle of it. */
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { ConeGeometry, SphereGeometry, TorusGeometry, type Group } from 'three';
import type { Batch } from '@/features/town/engine/batch';
import type { StreetState } from '../../../street/engine/state';
import { useMade } from './things';

const GOLD = '#f0b93f';
const COPPER = '#d98352';
const RED = '#c5303f';
const CREAM = '#fff4e6';

const drum = (b: Batch, r: number, h: number, color = RED) => {
    b.cyl(r, r, h, color, 0, 0, 0, { sides: 20 });
    for (const y of [0, h - 0.06])
        b.cyl(r + 0.05, r + 0.05, 0.08, GOLD, 0, y, 0, { sides: 20 });
    b.cyl(r - 0.03, r - 0.03, 0.03, CREAM, 0, h, 0, { sides: 20 });
};
const horn = (b: Batch, s: number) => {
    b.tube(
        [
            [0, 0, 0],
            [0, 0.9 * s, 0.05],
            [0, 1.5 * s, 0.3 * s],
            [0, 1.75 * s, 0.75 * s],
        ],
        0.1 * s,
        GOLD,
    );
    b.add(new ConeGeometry(0.6 * s, 0.95 * s, 18, 1, true), GOLD, {
        pos: [0, 1.85 * s, 1.15 * s],
        rot: [-Math.PI / 2 + 0.25, 0, 0],
    });
    b.add(new TorusGeometry(0.6 * s, 0.05 * s, 6, 22), '#d99a1f', {
        pos: [0, 1.73 * s, 1.61 * s],
        rot: [0.25, 0, 0],
    });
    b.add(
        new SphereGeometry(0.5 * s, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        '#8a5a2c',
        {
            pos: [0, 1.76 * s, 1.5 * s],
            rot: [Math.PI / 2 + 0.25, 0, 0],
            scale: [1, 0.1, 1],
        },
    );
};

/** From left to right: what shakes, where it is, and how it beats. */
const HORNS = [
    { x: -3.4, z: -0.6, s: 1.25, turn: -0.35 },
    { x: 3.4, z: -0.6, s: 1.25, turn: 0.35 },
    { x: -1.9, z: -1.1, s: 1.7, turn: -0.14 },
    { x: 1.9, z: -1.1, s: 1.7, turn: 0.14 },
] as const;

export function Orchestra({
    street,
    at,
    beat,
    big = () => true,
}: {
    street: StreetState;
    at: { x: number; y: number; z: number };
    /** How wild it is, from 0 (silent) to 1. */
    beat: () => number;
    /** The biggest horn of all is still there. */
    big?: () => boolean;
}) {
    const all = useRef<Group>(null);
    const drums = useRef<(Group | null)[]>([]);
    const horns = useRef<(Group | null)[]>([]);
    const pots = useRef<Group>(null);
    const main = useRef<Group>(null);
    const frame = useMade(street, (b) => {
        b.cyl(3.9, 4.1, 0.35, '#8a5a3c', 0, 0, -0.4, { sides: 22 });
        b.cyl(3.5, 3.6, 0.25, '#b87a52', 0, 0.35, -0.4, { sides: 22 });
        for (const x of [-2.6, 2.6])
            b.cyl(0.1, 0.12, 4.6, COPPER, x, 0.5, -1.7, { sides: 10 });
        b.cyl(0.09, 0.09, 5.2, COPPER, 0, 2.5, -1.7, {
            rot: [0, 0, Math.PI / 2],
            sides: 10,
        });
        for (let i = 0; i < 7; i++)
            b.cyl(
                0.09,
                0.09,
                1.2 + (i % 3) * 0.5,
                GOLD,
                -1.2 + i * 0.4,
                3.4,
                -1.9,
                { sides: 9 },
            );
        // Cogs
        for (const [x, y, r] of [
            [-1.5, 0.9, 0.42],
            [1.6, 0.85, 0.36],
        ])
            for (let i = 0; i < 9; i++) {
                const a = (i / 9) * Math.PI * 2;
                b.box(
                    0.16,
                    0.16,
                    0.14,
                    COPPER,
                    x + Math.cos(a) * r,
                    y + Math.sin(a) * r - 0.08,
                    0.95,
                    { rot: [0, 0, a] },
                );
                if (!i)
                    b.cyl(r, r, 0.12, '#c9703f', x, y - 0.06, 0.95, {
                        rot: [Math.PI / 2, 0, 0],
                        sides: 16,
                    });
            }
        b.box(0.7, 0.5, 0.6, '#7f1d3c', 0, 0.6, 0.3);
    });
    const big0 = useMade(street, (b) => {
        b.cyl(1.35, 1.35, 0.7, RED, 0, -0.35, 0, {
            sides: 26,
            rot: [Math.PI / 2, 0, 0],
        });
        b.cyl(1.24, 1.24, 0.76, CREAM, 0, -0.38, 0, {
            sides: 26,
            rot: [Math.PI / 2, 0, 0],
        });
        b.add(new TorusGeometry(1.34, 0.08, 6, 28), GOLD, {
            pos: [0, 0, 0.36],
        });
    });
    const snare = useMade(street, (b) => drum(b, 0.52, 0.5));
    const kettle = useMade(street, (b) => {
        b.add(
            new SphereGeometry(
                0.5,
                16,
                10,
                0,
                Math.PI * 2,
                Math.PI / 2,
                Math.PI / 2,
            ),
            COPPER,
            { pos: [0, 0.5, 0] },
        );
        b.cyl(0.52, 0.52, 0.08, GOLD, 0, 0.48, 0, { sides: 18 });
        b.cyl(0.48, 0.48, 0.03, CREAM, 0, 0.56, 0, { sides: 18 });
    });
    const cymbal = useMade(street, (b) => {
        b.cyl(0.5, 0.5, 0.035, '#f6d062', 0, 0, 0, { sides: 20 });
        b.add(new SphereGeometry(0.13, 10, 6), '#f6d062', {
            scale: [1, 0.6, 1],
        });
    });
    const pan = useMade(street, (b) => {
        b.cyl(0.3, 0.26, 0.14, '#6b6476', 0, -0.5, 0, {
            sides: 14,
            rot: [Math.PI / 2, 0, 0],
        });
        b.box(0.05, 0.4, 0.05, '#6b6476', 0, -0.2, 0);
    });
    const shapes = HORNS.map(({ s }) => s);
    const small = useMade(street, (b) => horn(b, shapes[0]));
    const large = useMade(street, (b) => horn(b, shapes[2]));
    useFrame(({ clock }) => {
        const k = street.calm ? beat() * 0.3 : beat();
        const time = clock.elapsedTime;
        if (!all.current || !pots.current || !main.current) return;
        all.current.position.set(
            at.x + Math.sin(time * 31) * 0.02 * k,
            at.y,
            at.z,
        );
        main.current.scale.setScalar(
            1 + Math.max(0, Math.sin(time * 8)) * 0.08 * k,
        );
        drums.current.forEach((each, i) => {
            if (each)
                each.scale.y =
                    1 - Math.max(0, Math.sin(time * 9 + i * 2)) * 0.16 * k;
        });
        horns.current.forEach((each, i) => {
            if (!each) return;
            each.visible = i !== 3 || big();
            each.scale.setScalar(
                1 + Math.max(0, Math.sin(time * 4.5 + i * 1.7)) * 0.1 * k,
            );
            each.rotation.z = Math.sin(time * 6 + i) * 0.05 * k;
        });
        pots.current.children.forEach((each, i) => {
            each.rotation.z = Math.sin(time * (5 + i) + i) * 0.5 * k;
        });
    });
    const { toon } = street.materials;
    return (
        <group ref={all} position={[at.x, at.y, at.z]}>
            <mesh geometry={frame} material={toon} />
            <group ref={main} position={[0, 2, -1.2]}>
                <mesh geometry={big0} material={toon} />
            </group>
            {[
                [-1.35, 0.6, 0.55],
                [1.35, 0.6, 0.55],
                [-2.5, 0.6, 0.1],
                [2.5, 0.6, 0.1],
            ].map(([x, y, z], i) => (
                <group
                    key={x}
                    ref={(group) => {
                        drums.current[i] = group;
                    }}
                    position={[x, y, z]}
                    rotation={[0.22, 0, x > 0 ? 0.16 : -0.16]}
                >
                    <mesh geometry={i < 2 ? snare : kettle} material={toon} />
                </group>
            ))}
            {[-2.9, 2.9].map((x) => (
                <group
                    key={x}
                    position={[x, 2.2, -0.2]}
                    rotation={[0.25, 0, x > 0 ? -0.2 : 0.2]}
                >
                    <mesh geometry={cymbal} material={toon} />
                </group>
            ))}
            {HORNS.map(({ x, z, s, turn }, i) => (
                <group
                    key={x}
                    ref={(group) => {
                        horns.current[i] = group;
                    }}
                    position={[x, 0.5, z]}
                    rotation-y={turn}
                >
                    <mesh geometry={s > 1.5 ? large : small} material={toon} />
                </group>
            ))}
            <group ref={pots} position={[0, 4.95, -1.7]}>
                {[-1.9, -1.15, -0.4, 0.4, 1.15, 1.9].map((x) => (
                    <group key={x} position-x={x}>
                        <mesh geometry={pan} material={toon} />
                    </group>
                ))}
            </group>
        </group>
    );
}
