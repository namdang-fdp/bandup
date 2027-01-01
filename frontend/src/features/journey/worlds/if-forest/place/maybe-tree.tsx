/** The Maybe Tree: a trunk as big as a house, a face that is never sure, and one golden bud. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { TorusGeometry, type Group, type Mesh } from 'three';
import { ease } from '@/features/town/engine/player';
import { newId, type Batch } from '@/features/town/engine/batch';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import type { Spot } from '../../../street/logic/spot';

export type TreeMood = 'asleep' | 'confused' | 'surprised' | 'happy';
const BARK = '#a8694a';
const DARK = '#8a5240';
const LINE = '#5a3340';

function drawTrunk(b: Batch) {
    const id = newId();
    b.cyl(1.9, 2.7, 3.2, BARK, 0, 0, 0, { sides: 16, id });
    b.cyl(1.7, 1.9, 2.8, BARK, 0, 3.2, 0, { sides: 16, id });
    // Roots all around, so big that you can hide behind them
    for (const [a, long] of [
        [-1.25, 4.4],
        [-0.62, 3.6],
        [0.62, 3.6],
        [1.25, 4.4],
        [2.2, 3.4],
        [-2.2, 3.4],
    ]) {
        const [s, c] = [Math.sin(a), Math.cos(a)];
        b.tube(
            [
                [s * 1.6, 1.7, c * 1.6],
                [s * 2.5, 0.75, c * 2.5],
                [s * (long - 0.7), 0.3, c * (long - 0.7)],
                [s * long, -0.05, c * long],
            ],
            0.42,
            BARK,
            { id },
        );
    }
    // Lines in the bark
    for (let i = 0; i < 14; i++) {
        const a = -1.5 + (i / 13) * 3;
        if (Math.abs(a) < 0.55) continue;
        b.box(
            0.05,
            0.9 + (i % 3) * 0.4,
            0.05,
            DARK,
            Math.sin(a) * 2.25,
            1.4 + (i % 4) * 0.7,
            Math.cos(a) * 2.25,
            {
                rot: [-0.14, a, 0],
            },
        );
    }
    // Two thick boughs that carry the leaves
    for (const side of [-1, 1])
        b.tube(
            [
                [side * 1, 5.4, -0.3],
                [side * 2.2, 6.6, -0.8],
                [side * 4.4, 7.4, -1.2],
            ],
            0.45,
            BARK,
            { id },
        );
}
function drawLeaves(b: Batch) {
    for (const [x, y, z, r, color] of [
        [-5.4, 8, -1.8, 2, '#4b8a5f'],
        [-3.2, 8.6, -2.6, 2.2, '#5f9e6e'],
        [5.4, 8, -1.8, 2, '#5f9e6e'],
        [3.2, 8.6, -2.6, 2.2, '#4b8a5f'],
        [0, 8.6, -3.4, 2.5, '#3f7d5c'],
        [-7.2, 7.2, -1.6, 1.4, '#78ad66'],
        [7.2, 7.2, -1.6, 1.4, '#78ad66'],
        [-1.7, 7, -1.9, 1.3, '#5f9e6e'],
        [1.7, 7, -1.9, 1.3, '#4b8a5f'],
    ] as const)
        b.blob(r, color, x, y, z, { facets: 3, scale: [1.15, 0.8, 1] });
    for (const [x, y, z] of [
        [-4.6, 7.2, -0.2],
        [-3, 7.6, -0.4],
        [4.5, 7.3, -0.2],
        [3, 7.6, -0.5],
        [6.3, 6.7, -0.5],
        [-6.4, 6.6, -0.5],
    ])
        for (let i = 0; i < 4; i++)
            b.blob(
                0.2,
                '#e0608f',
                x + Math.sin(i * 1.6) * 0.3,
                y + Math.cos(i * 1.6) * 0.25,
                z + 0.3,
                { facets: 1 },
            );
}
/** Brows, lids and a mouth. The eyes look at you, so they are drawn apart. */
const face = (mood: TreeMood) =>
    make((b) => {
        for (const side of [-1, 1]) {
            const x = side * 0.72;
            if (mood === 'asleep' || mood === 'happy')
                b.add(new TorusGeometry(0.3, 0.055, 6, 16, Math.PI), LINE, {
                    pos: [x, mood === 'happy' ? 3.85 : 4.02, 2.02],
                    rot: [-0.06, side * 0.3, mood === 'happy' ? 0 : Math.PI],
                });
            const [y, tilt] = {
                asleep: [4.45, 0.1],
                confused: [side > 0 ? 4.75 : 4.5, side > 0 ? 0.35 : -0.2],
                surprised: [4.85, 0.12],
                happy: [4.55, 0.15],
            }[mood];
            b.box(0.85, 0.17, 0.2, '#6f8f4a', x, y, 1.98, {
                rot: [0, side * 0.32, side * -tilt],
            });
        }
        if (mood === 'asleep') b.box(0.5, 0.07, 0.08, LINE, 0, 2.72, 2.2);
        if (mood === 'confused')
            b.tube(
                [
                    [-0.45, 2.72, 2.16],
                    [-0.15, 2.84, 2.22],
                    [0.15, 2.66, 2.22],
                    [0.45, 2.78, 2.16],
                ],
                0.05,
                LINE,
            );
        if (mood === 'surprised')
            b.add(ball(0.3, 16), LINE, {
                pos: [0, 2.66, 2.06],
                scale: [0.8, 1.15, 0.4],
            });
        if (mood === 'happy') {
            const id = newId();
            b.add(ball(0.55, 18), LINE, {
                pos: [0, 2.78, 1.96],
                scale: [1.1, 0.62, 0.45],
                id,
            });
            b.add(ball(0.3, 14), '#e0608f', {
                pos: [0, 2.6, 2.06],
                scale: [1, 0.45, 0.5],
                id,
            });
            for (const side of [-1, 1])
                b.add(ball(0.26, 14), '#e88a80', {
                    pos: [side * 1.2, 3.2, 1.72],
                    scale: [1, 0.6, 0.4],
                });
        }
    });
const MOODS: readonly TreeMood[] = ['asleep', 'confused', 'surprised', 'happy'];

const build = () => ({
    trunk: make(drawTrunk),
    leaves: make(drawLeaves, 3),
    nose: make((b) =>
        b.add(ball(0.3, 14), DARK, {
            pos: [0, 3.3, 2.16],
            scale: [0.85, 1.15, 0.75],
        }),
    ),
    eye: make((b) =>
        b.add(ball(0.36, 18), '#fff4e6', { scale: [0.95, 1.1, 0.4] }),
    ),
    pupil: make((b) => {
        const id = b.add(ball(0.17, 14), '#351d2d', { scale: [0.9, 1.1, 0.4] });
        b.add(ball(0.05, 8), '#ffffff', { pos: [0.05, 0.07, 0.07], id });
    }),
    arm: make((b) => {
        const id = newId();
        b.tube(
            [
                [0, 0, 0],
                [1.3, 0.35, 0.3],
                [2.5, -0.15, 0.9],
                [3.4, -0.7, 1.3],
            ],
            0.27,
            BARK,
            { id },
        );
        for (const [x, y, z] of [
            [4.2, -0.55, 1.6],
            [4.2, -1.05, 1.5],
            [3.9, -1.3, 1.3],
            [3.8, -0.15, 1.7],
        ])
            b.tube(
                [
                    [3.3, -0.66, 1.26],
                    [(3.3 + x) / 2, (-0.6 + y) / 2, 1.45],
                    [x, y, z],
                ],
                0.1,
                BARK,
                { id },
            );
        for (const [x, y, z, r] of [
            [1.6, 0.6, 0.4, 0.5],
            [2.3, 0.3, 0.8, 0.42],
            [0.9, 0.55, 0.1, 0.45],
        ])
            b.blob(r, '#5f9e6e', x, y, z, { facets: 2 });
    }),
    cup: make((b) => {
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            b.add(ball(0.5, 12), i % 2 ? '#5f9e6e' : '#4b8a5f', {
                pos: [Math.sin(a) * 0.55, 0.05, Math.cos(a) * 0.55],
                rot: [0, a, 0],
                scale: [0.5, 0.22, 1],
            });
        }
    }),
    petal: make((b) => {
        b.add(ball(0.5, 14), '#fbc93e', {
            pos: [0, 0.62, 0.05],
            scale: [0.72, 1.35, 0.3],
        });
    }),
    heart: make((b) => b.add(ball(0.34, 14), '#fff0a8', { pos: [0, 0.42, 0] })),
});

type Props = {
    street: StreetState<never>;
    at: Spot;
    /** All of it is read in every frame. */
    mood: () => TreeMood;
    /** How far the flower is open, from 0 to 1. */
    bloom?: () => number;
    /** -1 shakes its right arm, the left one in the picture; 1 the other one. */
    shakes?: () => number;
    /** It gets smaller, out of the way of what matters. */
    leaves?: boolean;
};
export function MaybeTree({
    street,
    at,
    mood,
    bloom = () => 0,
    shakes = () => 0,
    leaves = true,
}: Props) {
    const [parts] = useState(build);
    const [faces] = useState(() =>
        MOODS.map((name) => [name, face(name)] as const),
    );
    const shown = useRef<Record<string, Mesh | null>>({});
    const eyes = useRef<Group>(null);
    const pupils = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Group | null)[]>([]);
    const petals = useRef<(Group | null)[]>([]);
    const head = useRef<Group>(null);
    const open = useRef(0);
    useFrame(({ clock }, dt) => {
        const now = mood();
        const time = street.calm ? 0 : clock.elapsedTime;
        const talks = street.speaks('tree');
        street.setHead('tree', {
            x: at.x,
            y: 4.3,
            z: at.z + 2.2,
            seen: true,
        });
        for (const [name, mesh] of Object.entries(shown.current))
            if (mesh) mesh.visible = name === now;
        if (eyes.current)
            eyes.current.visible = now === 'confused' || now === 'surprised';
        const { you } = (street as unknown as StreetState).run.walk;
        const side = Math.max(-1, Math.min(1, (you.x - at.x) / 8));
        pupils.current.forEach((pupil, i) =>
            pupil?.position.set(
                (i ? 0.72 : -0.72) + side * 0.15,
                3.98 - (now === 'surprised' ? 0 : 0.12),
                2.24,
            ),
        );
        if (head.current)
            head.current.position.y = talks
                ? Math.abs(Math.sin(time * 7)) * 0.05
                : 0;
        const shaking = shakes();
        arms.current.forEach((arm, i) => {
            if (!arm) return;
            const mine = shaking === (i ? 1 : -1);
            const up = now === 'happy' ? 0.75 : now === 'surprised' ? 0.5 : 0;
            const to =
                up +
                Math.sin(time * 1.1 + i * 2) * 0.05 +
                (mine ? Math.sin(time * 22) * 0.22 + 0.3 : 0);
            arm.rotation.z += (to - arm.rotation.z) * ease(mine ? 30 : 5, dt);
        });
        open.current +=
            (bloom() - open.current) * ease(street.calm ? 99 : 2, dt);
        petals.current.forEach((petal, i) =>
            petal?.rotation.set(
                // Closed like hands, then wide
                (i % 2 ? 0.1 : 0.02) + open.current * (i % 2 ? 1.05 : 0.6),
                0,
                0,
            ),
        );
    });
    const { toon, cloth, bright } = street.materials;
    return (
        <group position={[at.x, 0, at.z]}>
            <mesh geometry={parts.trunk} material={toon} />
            {leaves && <mesh geometry={parts.leaves} material={toon} />}
            <group ref={head}>
                <mesh geometry={parts.nose} material={toon} />
                {faces.map(([name, shape]) => (
                    <mesh
                        key={name}
                        ref={(mesh) => {
                            shown.current[name] = mesh;
                        }}
                        geometry={shape}
                        material={toon}
                    />
                ))}
                <group ref={eyes}>
                    {[-0.72, 0.72].map((x, i) => (
                        <group key={x}>
                            <mesh
                                geometry={parts.eye}
                                material={cloth}
                                position={[x, 3.95, 2.06]}
                            />
                            <mesh
                                ref={(pupil) => {
                                    pupils.current[i] = pupil;
                                }}
                                geometry={parts.pupil}
                                material={cloth}
                            />
                        </group>
                    ))}
                </group>
            </group>
            {[-1, 1].map((side, i) => (
                <group
                    key={side}
                    position={[side * 1.7, 4.3, 0.5]}
                    scale-x={side}
                >
                    <group
                        ref={(arm) => {
                            arms.current[i] = arm;
                        }}
                    >
                        <mesh geometry={parts.arm} material={toon} />
                    </group>
                </group>
            ))}
            <group position={[0, 6.05, 0.3]} scale={1.85}>
                <mesh geometry={parts.cup} material={toon} />
                <mesh geometry={parts.heart} material={bright} />
                {Array.from({ length: 10 }, (_, i) => (
                    <group key={i} rotation-y={(i / 10) * Math.PI * 2}>
                        <group
                            position={[0, 0, i % 2 ? 0.24 : 0.12]}
                            ref={(petal) => {
                                petals.current[i] = petal;
                            }}
                        >
                            <mesh geometry={parts.petal} material={cloth} />
                        </group>
                    </group>
                ))}
            </group>
        </group>
    );
}
