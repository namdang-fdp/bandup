/** Bolt, the night guard: a thermos flask on one wheel, with a lamp on its head. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    DoubleSide,
    MeshBasicMaterial,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import { Disc } from '@/features/town/components/disc';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../street/engine/models';
import type { Person } from '../../../street/engine/person';
import type { StreetState } from '../../../street/engine/state';

const RED = '#d4502f';
const RED_DARK = '#a8351f';
const SAND = '#f2c48d';
const ROSE = '#e99c8f';
const PLUM = '#8c4f6d';
export type BoltMood = 'cross' | 'wary' | 'happy';
/** Where the lamp is, over the ground. */
export const LAMP_Y = 1.62;

const build = () => ({
    body: make((b) => {
        b.cyl(0.3, 0.33, 0.62, RED, 0, 0.4, 0, { sides: 20 });
        b.cyl(0.335, 0.3, 0.1, SAND, 0, 0.34, 0, { sides: 20 });
        // A stripe across, the belt, and what hangs on it
        b.box(0.62, 0.05, 0.02, SAND, 0, 0.55, 0.325, { rot: [0, 0, 0.35] });
        b.cyl(0.345, 0.345, 0.07, PLUM, 0, 0.62, 0, { sides: 20 });
        b.box(0.12, 0.1, 0.04, C.sun, 0, 0.605, 0.33);
        b.box(0.15, 0.17, 0.1, PLUM, -0.27, 0.5, 0.2, { rot: [0, -0.9, 0] });
        b.cyl(0.05, 0.05, 0.18, C.sun, 0.28, 0.5, 0.2);
        // The scarf
        b.add(new TorusGeometry(0.27, 0.07, 8, 20), C.paper, {
            pos: [0, 1.04, 0],
            rot: [Math.PI / 2, 0, 0],
        });
        b.box(0.14, 0.26, 0.05, C.paper, 0.08, 0.76, 0.33);
        for (const x of [0.03, 0.08, 0.13])
            b.box(0.02, 0.05, 0.05, ROSE, x, 0.73, 0.335);
        // Forks for the wheel
        for (const side of [-1, 1])
            b.box(0.05, 0.26, 0.09, ROSE, side * 0.11, 0.14, 0);
    }),
    head: make((b) => {
        b.cyl(0.25, 0.29, 0.3, RED, 0, 0.02, 0, { sides: 20 });
        b.box(0.36, 0.2, 0.06, C.sun, 0, 0.07, 0.245);
        b.cyl(0.19, 0.27, 0.13, SAND, 0, 0.32, 0, { sides: 20 });
        b.cyl(0.11, 0.15, 0.06, ROSE, 0, 0.45, 0, { sides: 16 });
        // The handle of a flask
        b.add(new TorusGeometry(0.14, 0.035, 8, 14, Math.PI), RED_DARK, {
            pos: [-0.26, 0.2, -0.03],
            rot: [0, 0, Math.PI / 2],
        });
        b.cyl(0.12, 0.09, 0.22, SAND, 0, 0.53, 0.05, {
            rot: [Math.PI / 2, 0, 0],
        });
        b.cyl(0.135, 0.135, 0.05, ROSE, 0, 0.62, 0.15, {
            rot: [Math.PI / 2, 0, 0],
        });
    }),
    glass: make((b) => {
        b.cyl(0.105, 0.105, 0.03, '#fff3b0', 0, 0.63, 0.185, {
            rot: [Math.PI / 2, 0, 0],
        });
    }),
    eyes: {
        cross: make((b) => {
            for (const side of [-1, 1]) {
                b.box(0.07, 0.07, 0.02, INK, side * 0.08, 0.11, 0.28);
                b.box(0.11, 0.03, 0.03, INK, side * 0.085, 0.2, 0.28, {
                    rot: [0, 0, side * 0.4],
                });
            }
            b.box(0.1, 0.018, 0.02, INK, 0, 0.085, 0.28);
        }),
        wary: make((b) => {
            for (const side of [-1, 1]) {
                b.box(0.08, 0.035, 0.02, INK, side * 0.08, 0.15, 0.28);
                b.box(0.11, 0.025, 0.03, INK, side * 0.085, 0.2, 0.28, {
                    rot: [0, 0, side * 0.15],
                });
            }
            b.box(0.06, 0.018, 0.02, INK, 0.02, 0.1, 0.28);
        }),
        happy: make((b) => {
            for (const side of [-1, 1])
                b.add(new TorusGeometry(0.04, 0.012, 5, 10, Math.PI), INK, {
                    pos: [side * 0.085, 0.15, 0.285],
                });
            b.add(new TorusGeometry(0.035, 0.01, 5, 10, Math.PI), INK, {
                pos: [0, 0.125, 0.285],
                rot: [0, 0, Math.PI],
            });
        }),
    },
    arm: make((b) => {
        b.add(ball(0.05, 10), ROSE, { pos: [0, 0, 0] });
        b.cyl(0.03, 0.035, 0.24, SAND, 0, -0.26, 0, { sides: 8 });
        b.add(ball(0.04, 8), ROSE, { pos: [0, -0.28, 0] });
        b.cyl(0.03, 0.03, 0.18, SAND, 0, -0.47, 0.03, {
            sides: 8,
            rot: [-0.3, 0, 0],
        });
        b.add(ball(0.06, 10), ROSE, { pos: [0, -0.5, 0.06] });
    }),
    wheel: make((b) => {
        b.cyl(0.19, 0.19, 0.12, PLUM, 0, -0.06, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 20,
        });
        b.cyl(0.08, 0.08, 0.15, SAND, 0, -0.075, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 6,
        });
    }),
});

/** A wedge of light on the ground, one metre long. */
function wedge(half: number) {
    const SIDES = 20;
    const at = new Float32Array(SIDES * 9);
    for (let i = 0; i < SIDES; i++) {
        const [a, b] = [i, i + 1].map((n) => (n / SIDES - 0.5) * 2 * half);
        at.set(
            [0, 0, 0, Math.sin(a), 0, Math.cos(a), Math.sin(b), 0, Math.cos(b)],
            i * 9,
        );
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(at, 3));
    return shape;
}

export type Light = {
    /** Metres. 0 is off. */
    far: number;
    /** Half of its width in radians: the same for the whole visit. */
    half: number;
    red?: boolean;
};

export function Bolt({
    street,
    at,
    mood,
    light,
}: {
    street: StreetState;
    at: () => Person | undefined;
    mood: () => BoltMood;
    light?: () => Light;
}) {
    const [parts] = useState(build);
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const wheel = useRef<Mesh>(null);
    const shadow = useRef<Mesh>(null);
    const beam = useRef<Mesh>(null);
    const arms = useRef<(Mesh | null)[]>([]);
    const faces = useRef<Partial<Record<BoltMood, Mesh | null>>>({});
    const [shine] = useState(() => ({
        shape: wedge(light?.().half ?? 0.4),
        paint: new MeshBasicMaterial({
            color: '#ffe48a',
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
            side: DoubleSide,
            blending: AdditiveBlending,
        }),
    }));
    useEffect(
        () =>
            street.onDispose(() => {
                shine.shape.dispose();
                shine.paint.dispose();
            }),
        [street, shine],
    );
    useFrame(({ clock }) => {
        if (!root.current || !rig.current || !head.current) return;
        const bolt = at();
        root.current.visible = !!bolt;
        if (shadow.current) shadow.current.visible = !!bolt;
        if (!bolt) {
            const last = street.heads.get('bolt');
            if (last) street.setHead('bolt', { ...last, seen: false });
            return;
        }
        const time = street.calm ? 0 : clock.elapsedTime;
        const { x, y, z, face, stride, pace } = bolt;
        root.current.position.set(x, y, z);
        root.current.rotation.y = face;
        // The light stays level when he leans.
        rig.current.rotation.set(pace * 0.12, 0, Math.sin(time * 1.8) * 0.02);
        shadow.current?.position.set(x, y + 0.02, z);
        street.setHead('bolt', { x, y: y + 1.3, z, seen: true });
        if (wheel.current) wheel.current.rotation.x = stride;
        const now = mood();
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === now;
        head.current.rotation.x = street.speaks('bolt')
            ? Math.sin(time * 9) * 0.05
            : 0;
        arms.current.forEach((arm, i) => {
            const side = i ? 1 : -1;
            arm?.rotation.set(
                now === 'happy' ? -0.5 : Math.sin(stride + i * 3) * 0.2 * pace,
                0,
                side * (now === 'happy' ? -0.25 : 0.4),
            );
        });
        const lamp = light?.();
        if (!beam.current) return;
        beam.current.visible = !!lamp?.far;
        if (!lamp?.far) return;
        beam.current.scale.set(lamp.far, 1, lamp.far);
        shine.paint.color.set(lamp.red ? '#ff6a4a' : '#ffe48a');
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            <group ref={root}>
                <group ref={rig} scale={1.08}>
                    <mesh geometry={parts.body} material={cloth} />
                    <group ref={head} position-y={1.08}>
                        <mesh geometry={parts.head} material={cloth} />
                        <mesh geometry={parts.glass} material={bright} />
                        {Object.entries(parts.eyes).map(([name, eyes]) => (
                            <mesh
                                key={name}
                                ref={(mesh) => {
                                    faces.current[name as BoltMood] = mesh;
                                }}
                                geometry={eyes}
                                material={cloth}
                            />
                        ))}
                    </group>
                    {[-1, 1].map((side, i) => (
                        <mesh
                            key={side}
                            ref={(arm) => {
                                arms.current[i] = arm;
                            }}
                            geometry={parts.arm}
                            material={cloth}
                            position={[side * 0.34, 0.95, 0]}
                        />
                    ))}
                    <mesh
                        ref={wheel}
                        geometry={parts.wheel}
                        material={cloth}
                        position-y={0.19}
                    />
                </group>
                <mesh
                    ref={beam}
                    geometry={shine.shape}
                    material={shine.paint}
                    position-y={0.045}
                    layers={1}
                    frustumCulled={false}
                    visible={false}
                />
            </group>
            <Disc ref={shadow} scale={1.3} />
        </>
    );
}
