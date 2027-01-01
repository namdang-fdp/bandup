/** The four small robots at the counter. They do exactly what they are told. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../street/engine/models';
import type { Person } from '../../../street/engine/person';
import type { StreetState } from '../../../street/engine/state';

export const COLORS = ['#8cc4ea', '#9dc3a0', '#f6d98f', '#e9a9bd'] as const;
/** What it holds while it works. */
export type Tool =
    'none' | 'brush' | 'spanner' | 'mop' | 'tape' | 'camera' | 'can' | 'rope';

const build = (color: string) => ({
    body: make((b) => {
        b.box(0.46, 0.4, 0.38, color, 0, 0.16, 0);
        b.box(0.5, 0.05, 0.42, INK, 0, 0.14, 0);
        b.box(0.2, 0.12, 0.02, C.cream, 0, 0.26, 0.2);
        for (const side of [-1, 1])
            b.cyl(0.13, 0.13, 0.08, INK, side * 0.25, 0.09, 0, {
                rot: [0, 0, Math.PI / 2],
                sides: 14,
            });
        b.cyl(0.05, 0.05, 0.08, INK, 0, 0.56, 0);
    }),
    head: make((b) => {
        b.box(0.4, 0.28, 0.34, color, 0, 0, 0);
        b.add(ball(0.1, 14), C.paper, {
            pos: [0, 0.14, 0.16],
            scale: [1, 1, 0.6],
        });
        b.add(ball(0.05, 10), INK, {
            pos: [0, 0.14, 0.215],
            scale: [1, 1.2, 0.5],
        });
        b.cyl(0.012, 0.012, 0.16, INK, 0.1, 0.28, 0, { sides: 6 });
        b.add(ball(0.04, 8), C.red, { pos: [0.1, 0.46, 0] });
    }),
    arm: make((b) => {
        b.cyl(0.03, 0.03, 0.24, C.steel, 0, -0.24, 0, { sides: 8 });
        b.add(ball(0.055, 8), color, { pos: [0, -0.26, 0] });
    }),
});
const buildTools = () => ({
    brush: make((b) => {
        b.cyl(0.02, 0.02, 0.4, C.wood, 0, 0, 0, { sides: 6 });
        b.box(0.16, 0.14, 0.06, '#e77fa4', 0, 0.38, 0);
    }),
    spanner: make((b) => {
        b.box(0.06, 0.4, 0.04, C.steel, 0, 0, 0);
        b.box(0.16, 0.06, 0.05, C.steel, 0, 0.38, 0);
        for (const x of [-0.06, 0.06])
            b.box(0.04, 0.1, 0.05, C.steel, x, 0.42, 0);
    }),
    mop: make((b) => {
        b.cyl(0.02, 0.02, 0.6, C.wood, 0, 0, 0, { sides: 6 });
        for (let i = -2; i < 3; i++)
            b.box(0.05, 0.16, 0.06, C.paper, i * 0.05, -0.12, 0);
    }),
    tape: make((b) => {
        b.cyl(0.1, 0.1, 0.07, C.sun, 0, 0.1, 0, { rot: [Math.PI / 2, 0, 0] });
        b.box(0.03, 0.02, 0.9, C.sun, 0, 0.06, 0.5);
    }),
    camera: make((b) => {
        b.box(0.24, 0.16, 0.12, INK, 0, 0.1, 0);
        b.cyl(0.06, 0.06, 0.08, C.paper, 0, 0.14, 0.08, {
            rot: [Math.PI / 2, 0, 0],
        });
        b.box(0.06, 0.06, 0.05, C.sun, 0.07, 0.26, 0);
    }),
    can: make((b) => {
        b.cyl(0.1, 0.13, 0.18, C.red, 0, 0.02, 0);
        b.tube(
            [
                [0.05, 0.16, 0],
                [0.2, 0.26, 0],
                [0.32, 0.18, 0],
            ],
            0.02,
            C.steel,
        );
    }),
    rope: make((b) => {
        for (let i = 0; i < 4; i++)
            b.cyl(0.13, 0.13, 0.03, '#d9b98a', 0, i * 0.035, 0, { sides: 14 });
    }),
});

export function Helper({
    street,
    n,
    at,
    tool,
    sits,
    tilts,
}: {
    street: StreetState;
    n: number;
    at: () => Person;
    /** What it does right now. */
    tool: () => Tool;
    /** It rests: you have said that all is done. */
    sits?: () => boolean;
    /** It has not understood. */
    tilts?: () => boolean;
}) {
    const [parts] = useState(() => build(COLORS[n]));
    const [tools] = useState(buildTools);
    const root = useRef<Group>(null);
    const head = useRef<Group>(null);
    const arms = useRef<(Mesh | null)[]>([]);
    const held = useRef<Partial<Record<string, Mesh | null>>>({});
    const shadow = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (!root.current || !head.current) return;
        const { x, y, z, face, pace } = at();
        const time = street.calm ? 0 : clock.elapsedTime + n;
        const now = tool();
        const works = now !== 'none';
        root.current.position.set(
            x,
            y -
                (sits?.() ? 0.07 : 0) +
                Math.abs(Math.sin(time * 12)) * 0.03 * pace,
            z,
        );
        root.current.rotation.y = face;
        shadow.current?.position.set(x, y + 0.02, z);
        head.current.rotation.z = tilts?.() ? 0.5 : Math.sin(time * 1.3) * 0.06;
        arms.current.forEach((arm, i) =>
            arm?.rotation.set(
                works && i ? -1.5 + Math.sin(time * 14) * 0.4 : 0,
                0,
                (i ? 1 : -1) * 0.25,
            ),
        );
        for (const [name, mesh] of Object.entries(held.current)) {
            if (!mesh) continue;
            mesh.visible = name === now;
            mesh.rotation.x = 0.5 + Math.sin(time * 14) * 0.35;
        }
    });
    const { cloth } = street.materials;
    return (
        <>
            <group ref={root} scale={1.15}>
                <mesh geometry={parts.body} material={cloth} />
                <group ref={head} position-y={0.62}>
                    <mesh geometry={parts.head} material={cloth} />
                </group>
                {[-1, 1].map((side, i) => (
                    <mesh
                        key={side}
                        ref={(arm) => {
                            arms.current[i] = arm;
                        }}
                        geometry={parts.arm}
                        material={cloth}
                        position={[side * 0.28, 0.5, 0]}
                    />
                ))}
                <group position={[0.3, 0.45, 0.26]}>
                    {Object.entries(tools).map(([name, shape]) => (
                        <mesh
                            key={name}
                            ref={(mesh) => {
                                held.current[name] = mesh;
                            }}
                            geometry={shape}
                            material={cloth}
                            visible={false}
                        />
                    ))}
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}
