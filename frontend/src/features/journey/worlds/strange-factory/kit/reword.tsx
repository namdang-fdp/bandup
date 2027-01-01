/** Reword, the old printing machine, and the small printer on wheels that jumps out of it. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    CylinderGeometry,
    SphereGeometry,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import type { Batch } from '@/features/town/engine/batch';
import { Disc } from '@/features/town/components/disc';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../street/engine/models';
import type { Person } from '../../../street/engine/person';
import type { StreetState } from '../../../street/engine/state';

const BODY = '#2f7f86';
const DARK = '#1f5560';
const GOLD = '#f0b93f';
const RUST = '#b8405a';
export type Mood = 'smirk' | 'confused' | 'happy';

/** An eye is the end of a paper roll; what it looks like changes with the mood. */
function eyes(b: Batch, mood: Mood, z: number, s: number) {
    for (const side of [-1, 1]) {
        const x = side * 0.92 * s;
        if (mood === 'happy')
            b.add(new TorusGeometry(0.26 * s, 0.07 * s, 6, 16, Math.PI), INK, {
                pos: [x, -0.05 * s, z],
            });
        else {
            const wide = mood === 'confused';
            b.add(ball((wide ? 0.2 : 0.17) * s, 14), INK, {
                pos: [
                    x + (wide ? side * 0.1 * s : 0.06 * s),
                    (wide ? side * 0.08 : -0.06) * s,
                    z,
                ],
                scale: [1, 1.15, 0.4],
            });
            b.add(ball(0.05 * s, 8), C.paper, {
                pos: [x + 0.1 * s, 0.05 * s, z + 0.07 * s],
            });
        }
        // Brows of brass
        const tilt = { smirk: -0.32, confused: 0.4, happy: 0.1 }[mood];
        b.box(0.8 * s, 0.12 * s, 0.14 * s, GOLD, x, 0.5 * s, z, {
            rot: [0, 0, side * tilt],
        });
    }
}

const buildBig = () => ({
    body: make((b) => {
        // Feet, a broad body and a round top
        for (const side of [-1, 1]) {
            b.box(1.1, 0.34, 1.9, GOLD, side * 2.05, 0, 0.1);
            b.box(0.9, 1.5, 1.6, BODY, side * 2.1, 0.3, 0);
            b.box(0.6, 0.7, 0.06, DARK, side * 2.1, 0.7, 0.82);
        }
        b.box(4.3, 3, 1.6, BODY, 0, 0.3, -0.1);
        b.add(
            new CylinderGeometry(2.1, 2.1, 1.6, 34, 1, false, 0, Math.PI),
            BODY,
            {
                pos: [0, 3.3, -0.1],
                rot: [Math.PI / 2, Math.PI / 2, 0],
                scale: [0.42, 1, 1],
            },
        );
        b.box(4.5, 0.16, 1.76, GOLD, 0, 3.22, -0.1);
        b.box(4.5, 0.14, 1.76, GOLD, 0, 1.86, -0.1);
        // Two dark holes for the eyes
        for (const side of [-1, 1])
            b.box(1.7, 1.1, 0.1, INK, side * 0.95, 2.06, 0.68);
        // The mouth
        b.box(2.5, 1.02, 0.16, GOLD, 0, 0.72, 0.74);
        b.box(2.16, 0.72, 0.1, INK, 0, 0.87, 0.8);
        // Lips that roll
        for (const [y, z] of [
            [0.5, 1.2],
            [0.34, 1.5],
        ])
            b.cyl(0.13, 0.13, 2.5, GOLD, 0, y - 1.25, z, {
                rot: [0, 0, Math.PI / 2],
            });
        for (const side of [-1, 1])
            b.box(0.16, 0.7, 0.7, GOLD, side * 1.28, 0, 1.3);
        // Brass pipes over its head
        b.tube(
            [
                [0.5, 4, -0.1],
                [0.5, 4.9, -0.1],
                [1.3, 5, -0.1],
                [1.5, 4.5, -0.1],
                [2.3, 4.4, -0.1],
                [2.4, 3, -0.1],
            ],
            0.17,
            GOLD,
        );
        b.tube(
            [
                [-1.5, 3.6, -0.1],
                [-2.2, 3.9, -0.1],
                [-2.7, 3.4, -0.1],
                [-2.6, 2, -0.1],
            ],
            0.15,
            GOLD,
        );
        b.cyl(0.34, 0.5, 0.5, BODY, 0, 4.05, -0.1);
        b.add(new SphereGeometry(0.3, 14, 10), GOLD, { pos: [0, 4.6, -0.1] });
        // A shell on the forehead
        for (let i = 0; i < 7; i++)
            b.box(0.09, 0.56, 0.06, GOLD, 0, 3.42, 0.74, {
                rot: [0, 0, (i - 3) * 0.3],
            });
        for (let i = 0; i < 10; i++)
            b.add(ball(0.05, 8), GOLD, {
                pos: [-2 + i * 0.444, 3.3, 0.8],
            });
    }),
    lamps: make((b) => {
        for (const side of [-1, 1])
            b.add(ball(0.2, 12), '#ffd98a', {
                pos: [side * 1.62, 1.45, 0.9],
                scale: [1, 1.3, 1],
            });
    }),
    roll: make((b) => {
        b.cyl(0.46, 0.46, 1.45, C.paper, 0, -0.725, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 24,
        });
        for (const side of [-1, 1])
            b.cyl(0.14, 0.14, 0.16, GOLD, side * 0.78, -0.08, 0, {
                rot: [0, 0, Math.PI / 2],
            });
        // One loose edge, so you see it turn
        b.box(1.44, 0.05, 0.05, '#cdbfd8', 0, 0.44, 0);
    }),
    eyes: {
        smirk: make((b) => eyes(b, 'smirk', 0.5, 1)),
        confused: make((b) => eyes(b, 'confused', 0.5, 1)),
        happy: make((b) => eyes(b, 'happy', 0.5, 1)),
    },
    wheel: make((b) => {
        b.add(new TorusGeometry(0.95, 0.13, 8, 30), RUST, {});
        for (let i = 0; i < 4; i++)
            b.box(0.1, 1.8, 0.1, RUST, 0, -0.9, 0, {
                rot: [0, 0, (i * Math.PI) / 4],
            });
        b.add(new TorusGeometry(0.3, 0.12, 8, 18), GOLD, { pos: [0, 0, 0.1] });
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            b.box(
                0.17,
                0.16,
                0.16,
                GOLD,
                Math.sin(a) * 1.06,
                Math.cos(a) * 1.06 - 0.08,
                0,
                {
                    rot: [0, 0, -a],
                },
            );
        }
    }),
    tongue: make((b) => {
        b.box(1.6, 0.03, 1.1, C.paper, 0, 0, 0.55);
        for (let i = 0; i < 3; i++)
            b.box(
                1.1 - i * 0.2,
                0.02,
                0.05,
                '#8f7f95',
                -0.1,
                0.03,
                0.4 + i * 0.2,
            );
    }),
    ribbon: [0, 1, 2, 3].map((i) =>
        make((b) => {
            const side = i % 2 ? 1 : -1;
            const long = 1.9 + (i >> 1) * 0.7;
            b.tube(
                [
                    [0, 0, 0],
                    [side * long * 0.35, 0.7, 0.1],
                    [side * long * 0.75, 0.3, 0.2],
                    [side * long, 0.8, 0.05],
                    [side * long * 1.15, 0.2, 0.15],
                ],
                0.12,
                C.paper,
                { scale: [1, 1, 2.2] },
            );
        }),
    ),
    bow: make((b) => {
        for (const side of [-1, 1]) {
            b.add(new TorusGeometry(0.34, 0.12, 8, 16), C.paper, {
                pos: [side * 0.4, 0, 0],
                scale: [1, 0.7, 1],
            });
            b.box(0.18, 0.7, 0.05, C.paper, side * 0.2, -0.75, 0, {
                rot: [0, 0, side * 0.3],
            });
        }
        b.add(ball(0.17, 10), C.sun, {});
    }),
});

export function Reword({
    street,
    at,
    mood,
    prints,
    bow,
    shakes,
}: {
    street: StreetState;
    at: { x: number; y?: number; z: number; scale?: number };
    mood: () => Mood;
    /** Paper comes out of its mouth. */
    prints?: () => boolean;
    bow?: () => boolean;
    /** It hums, or it is angry. */
    shakes?: () => number;
}) {
    const [parts] = useState(buildBig);
    const root = useRef<Group>(null);
    const faces = useRef<Partial<Record<Mood, Mesh | null>>>({});
    const rolls = useRef<(Mesh | null)[]>([]);
    const wheels = useRef<(Mesh | null)[]>([]);
    const ribbons = useRef<(Mesh | null)[]>([]);
    const tongue = useRef<Mesh>(null);
    const tie = useRef<Mesh>(null);
    const out = useRef(0);
    const { x, y = 0, z, scale = 1 } = at;
    useFrame(({ clock }, dt) => {
        if (!root.current) return;
        const time = street.calm ? 0 : clock.elapsedTime;
        const now = mood();
        const talks = street.speaks('reword');
        const rocks = (shakes?.() ?? 0.25) + (talks ? 0.5 : 0);
        root.current.position.y =
            y + Math.abs(Math.sin(time * 7)) * 0.05 * rocks;
        root.current.rotation.z = Math.sin(time * 5) * 0.008 * rocks;
        street.setHead('reword', {
            x,
            y: y + 2.5 * scale,
            z: z + 0.6 * scale,
            seen: true,
        });
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === now;
        rolls.current.forEach((roll) => {
            if (roll) roll.rotation.x = time * (1 + rocks * 2);
        });
        wheels.current.forEach((wheel, i) => {
            if (wheel) wheel.rotation.z = time * (i ? -1 : 1) * (0.6 + rocks);
        });
        ribbons.current.forEach((ribbon, i) => {
            ribbon?.rotation.set(
                Math.sin(time * 1.6 + i) * 0.12,
                Math.sin(time * 1.1 + i * 2) * 0.2,
                Math.sin(time * 2 + i * 1.3) * 0.1,
            );
        });
        out.current +=
            (Number(prints?.() || talks) - out.current) * Math.min(1, dt * 4);
        if (tongue.current) {
            tongue.current.scale.z = 0.3 + out.current * 0.9;
            tongue.current.rotation.x =
                0.35 + Math.sin(time * 12) * 0.05 * out.current;
        }
        if (tie.current) tie.current.visible = !!bow?.();
    });
    const { cloth, glow } = street.materials;
    return (
        <group ref={root} position={[x, y, z]} scale={scale}>
            <mesh geometry={parts.body} material={cloth} />
            <mesh geometry={parts.lamps} material={glow} />
            {[-1, 1].map((side, i) => (
                <group key={side}>
                    <mesh
                        ref={(roll) => {
                            rolls.current[i] = roll;
                        }}
                        geometry={parts.roll}
                        material={cloth}
                        position={[side * 0.95, 2.6, 0.75]}
                    />
                    <mesh
                        ref={(wheel) => {
                            wheels.current[i] = wheel;
                        }}
                        geometry={parts.wheel}
                        material={cloth}
                        position={[side * 2.75, 1.5, 0.35]}
                    />
                </group>
            ))}
            <group position={[0, 2.6, 0.75]}>
                {Object.entries(parts.eyes).map(([name, shape]) => (
                    <mesh
                        key={name}
                        ref={(mesh) => {
                            faces.current[name as Mood] = mesh;
                        }}
                        geometry={shape}
                        material={cloth}
                    />
                ))}
            </group>
            <mesh
                ref={tongue}
                geometry={parts.tongue}
                material={cloth}
                position={[0, 1, 0.84]}
            />
            {parts.ribbon.map((shape, i) => (
                <mesh
                    key={shape.id}
                    ref={(ribbon) => {
                        ribbons.current[i] = ribbon;
                    }}
                    geometry={shape}
                    material={cloth}
                    position={[i % 2 ? 1 : -1, 3.7, -0.3 - (i >> 1) * 0.2]}
                />
            ))}
            <mesh
                ref={tie}
                geometry={parts.bow}
                material={cloth}
                position={[0, 0.9, 1.7]}
                visible={false}
            />
        </group>
    );
}

const buildSmall = () => ({
    body: make((b) => {
        b.box(0.8, 0.5, 0.62, BODY, 0, 0.24, 0);
        b.box(0.88, 0.08, 0.7, GOLD, 0, 0.7, 0);
        b.box(0.86, 0.07, 0.68, GOLD, 0, 0.22, 0);
        b.add(
            new CylinderGeometry(0.36, 0.36, 0.56, 20, 1, false, 0, Math.PI),
            BODY,
            {
                pos: [0, 0.78, 0],
                rot: [Math.PI / 2, Math.PI / 2, 0],
                scale: [0.6, 1, 1],
            },
        );
        b.box(0.5, 0.14, 0.04, INK, 0, 0.32, 0.31);
        b.tube(
            [
                [0.2, 0.95, 0],
                [0.2, 1.2, 0],
                [0.42, 1.18, 0],
            ],
            0.05,
            GOLD,
        );
    }),
    wheel: make((b) => {
        b.cyl(0.15, 0.15, 0.08, RUST, 0, -0.04, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 16,
        });
        b.box(0.1, 0.24, 0.05, GOLD, 0, -0.12, 0);
    }),
    paper: make((b) => {
        b.box(0.46, 0.02, 0.4, C.paper, 0, 0, 0.2);
        for (const z of [0.16, 0.24, 0.32])
            b.box(0.3, 0.02, 0.025, '#8f7f95', 0, 0.01, z);
    }),
    lamp: make((b) => {
        b.add(ball(0.06, 10), '#ffe08a', {});
    }),
    eyes: {
        smirk: make((b) => eyes(b, 'smirk', 0.34, 0.2)),
        confused: make((b) => eyes(b, 'confused', 0.34, 0.2)),
        happy: make((b) => eyes(b, 'happy', 0.34, 0.2)),
    },
    rolls: make((b) => {
        for (const side of [-1, 1])
            b.cyl(0.11, 0.11, 0.05, C.paper, side * 0.18, 0, 0.3, {
                rot: [Math.PI / 2, 0, 0],
                sides: 18,
            });
    }),
});

/** Drives like a toy car. It has the voice of the big one. */
export function Printer({
    street,
    at,
    mood,
    lit,
    order,
}: {
    street: StreetState;
    /** Nothing: it is not there. */
    at: () => Person | undefined;
    mood: () => Mood;
    /** How bright its lamps are, from 0 to 1. */
    lit?: () => number;
    /** The order is in its mouth. */
    order?: () => boolean;
}) {
    const [parts] = useState(buildSmall);
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const wheels = useRef<(Mesh | null)[]>([]);
    const faces = useRef<Partial<Record<Mood, Mesh | null>>>({});
    const paper = useRef<Mesh>(null);
    const lamps = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        if (!root.current || !rig.current) return;
        const now = at();
        root.current.visible = !!now;
        if (shadow.current) shadow.current.visible = !!now;
        if (!now) return;
        const time = street.calm ? 0 : clock.elapsedTime;
        const { x, y, z, air, face, stride, pace } = now;
        root.current.position.set(x, y + air, z);
        root.current.rotation.y = face;
        shadow.current?.position.set(x, y + 0.02, z);
        street.setHead('reword', { x, y: y + air + 1, z, seen: true });
        rig.current.position.y = Math.abs(Math.sin(time * 14)) * 0.05 * pace;
        rig.current.rotation.z = Math.sin(time * 9) * 0.05 * pace;
        wheels.current.forEach((wheel) => {
            if (wheel) wheel.rotation.x = stride;
        });
        const feels = mood();
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === feels;
        if (paper.current) paper.current.visible = order?.() ?? true;
        for (const lamp of lamps.current)
            lamp?.scale.setScalar(0.7 + (lit?.() ?? 0.5) * 1.3);
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            <group ref={root} scale={1.15}>
                <group ref={rig}>
                    <mesh geometry={parts.body} material={cloth} />
                    {[-1, 1].map((side, i) => (
                        <mesh
                            key={side}
                            ref={(lamp) => {
                                lamps.current[i] = lamp;
                            }}
                            geometry={parts.lamp}
                            material={bright}
                            position={[side * 0.36, 0.64, 0.33]}
                        />
                    ))}
                    <group position={[0, 0.56, 0]}>
                        <mesh geometry={parts.rolls} material={cloth} />
                        {Object.entries(parts.eyes).map(([name, shape]) => (
                            <mesh
                                key={name}
                                ref={(mesh) => {
                                    faces.current[name as Mood] = mesh;
                                }}
                                geometry={shape}
                                material={cloth}
                            />
                        ))}
                    </group>
                    <mesh
                        ref={paper}
                        geometry={parts.paper}
                        material={bright}
                        position={[0, 0.38, 0.28]}
                        rotation-x={0.3}
                    />
                </group>
                {[
                    [-0.44, 0.22],
                    [0.44, 0.22],
                    [-0.44, -0.22],
                    [0.44, -0.22],
                ].map(([x, z], i) => (
                    <mesh
                        key={`${x} ${z}`}
                        ref={(wheel) => {
                            wheels.current[i] = wheel;
                        }}
                        geometry={parts.wheel}
                        material={cloth}
                        position={[x, 0.15, z]}
                    />
                ))}
            </group>
            <Disc ref={shadow} scale={1.7} />
        </>
    );
}
