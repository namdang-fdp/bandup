import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { ConeGeometry, type Group, type Mesh } from 'three';
import { C } from '@/features/town/kit/draw';

import type { Point } from '../../../street/chapter';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { ease } from '@/features/town/engine/player';

const GREEN = '#3fae5a';
const DARK = '#2b8f6a';
const INK = '#351d2d';
const build = () => ({
    body: make((b) => {
        const id = b.add(ball(0.19, 18), GREEN, {
            pos: [0, 0.25, 0],
            scale: [1, 1.25, 0.95],
        });
        b.add(ball(0.13, 14), '#f5d657', {
            pos: [0, 0.22, 0.085],
            scale: [0.95, 1.25, 0.75],
            id,
        });
        for (const side of [-1, 1]) {
            b.cyl(0.018, 0.022, 0.07, '#f08a3c', side * 0.07, 0, 0.03);
            b.box(0.07, 0.025, 0.1, '#f08a3c', side * 0.07, 0, 0.06);
        }
        for (const [i, color] of [C.blue, DARK, C.red].entries())
            b.add(ball(0.05, 10), color, {
                pos: [(i - 1) * 0.05, 0.05, -0.24],
                rot: [-0.9, 0, 0],
                scale: [0.7, 0.45, 3],
            });
    }),
    head: make((b) => {
        const id = b.add(ball(0.155, 18), GREEN, { pos: [0, 0.1, 0] });
        for (const side of [-1, 1]) {
            b.add(ball(0.062, 12), '#fffaf0', {
                pos: [side * 0.075, 0.125, 0.105],
                scale: [1, 1.1, 0.6],
                id,
            });
            b.add(ball(0.026, 8), INK, {
                pos: [side * 0.07, 0.125, 0.145],
                scale: [1, 1.15, 0.5],
            });
            b.add(ball(0.03, 8), '#ff9d7a', {
                pos: [side * 0.115, 0.06, 0.1],
                scale: [1, 0.7, 0.4],
            });
        }
        b.add(new ConeGeometry(0.055, 0.15, 10), '#f6b63c', {
            pos: [0, 0.075, 0.185],
            rot: [Math.PI / 2 + 0.55, 0, 0],
        });
    }),
    jaw: make((b) =>
        b.add(new ConeGeometry(0.036, 0.08, 8), '#d98b25', {
            pos: [0, 0, 0.035],
            rot: [Math.PI / 2, 0, 0],
        }),
    ),
    crest: make((b) => {
        for (const [i, color] of ['#f5d657', C.red, '#f5d657'].entries())
            b.add(ball(0.035, 10), color, {
                pos: [(i - 1) * 0.045, 0.1 + (i === 1 ? 0.03 : 0), 0],
                rot: [0, 0, (1 - i) * 0.35],
                scale: [0.75, 3, 0.55],
            });
    }),
    wing: make((b) => {
        b.add(ball(0.13, 14), DARK, {
            pos: [0, -0.1, 0],
            scale: [0.35, 1.2, 0.85],
        });
        b.add(ball(0.07, 10), C.blue, {
            pos: [0, -0.2, -0.02],
            scale: [0.4, 1.1, 0.9],
        });
    }),
    book: make((b) => {
        b.box(0.05, 0.2, 0.16, C.pink, 0, 0, 0);
        b.box(0.035, 0.185, 0.165, C.cream, 0, 0.008, 0.008);
    }),
});

export type KikiState = Point & {
    face: number;
    /** 0: flat, 1: straight up. */
    crest?: number;
    /** Beats its wings. */
    flap?: boolean;
    /** The head bends to one side: it thinks or listens. */
    tilt?: number;
    /** Busy with its lunch: the head goes down and up. */
    eats?: boolean;
    book?: boolean;
    size?: number;
};
/** Kiki, the parrot that says everything by heart. */
export function Kiki({
    street,
    at,
}: {
    street: StreetState;
    at: () => KikiState | undefined;
}) {
    const [parts] = useState(build);
    const root = useRef<Group>(null);
    const head = useRef<Group>(null);
    const crest = useRef<Mesh>(null);
    const jaw = useRef<Mesh>(null);
    const book = useRef<Mesh>(null);
    const wings = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }, dt) => {
        const own = at();
        if (!root.current || !head.current || !crest.current) return;
        root.current.visible = !!own;
        if (!own) return;
        const time = street.calm ? 0 : clock.elapsedTime;
        const size = own.size ?? 1.25;
        root.current.position.set(own.x, own.y, own.z);
        root.current.rotation.y = own.face;
        root.current.scale.setScalar(size);
        const talks = street.speaks('kiki');
        const k = street.calm ? 1 : ease(9, dt);
        head.current.rotation.z +=
            ((own.tilt ?? 0) - head.current.rotation.z) * k;
        const down = own.eats ? 0.55 + Math.sin(time * 7) * 0.45 : 0;
        head.current.rotation.x += (down - head.current.rotation.x) * k;
        head.current.position.y =
            0.42 + (talks ? Math.abs(Math.sin(time * 9)) * 0.03 : 0);
        const up = own.crest ?? 0.35;
        crest.current.rotation.x +=
            (-1.25 * (1 - up) - crest.current.rotation.x) * k;
        if (jaw.current)
            jaw.current.rotation.x = talks
                ? 0.3 + Math.abs(Math.sin(time * 13)) * 0.6
                : 0.1;
        wings.current.forEach((wing, i) => {
            if (!wing) return;
            const side = i ? 1 : -1;
            const beat = own.flap ? 1.5 + Math.sin(time * 26) * 0.8 : 0.12;
            wing.rotation.z +=
                (side * beat - wing.rotation.z) * (own.flap ? 1 : k);
        });
        if (book.current) book.current.visible = own.book ?? true;
        street.setHead('kiki', {
            x: own.x,
            y: own.y + 0.55 * size,
            z: own.z,
            seen: true,
        });
    });
    const { cloth } = street.materials;
    return (
        <group ref={root}>
            <mesh geometry={parts.body} material={cloth} />
            {[-1, 1].map((side, i) => (
                <mesh
                    key={side}
                    ref={(mesh) => {
                        wings.current[i] = mesh;
                    }}
                    geometry={parts.wing}
                    material={cloth}
                    position={[side * 0.17, 0.36, 0]}
                />
            ))}
            <mesh
                ref={book}
                geometry={parts.book}
                material={cloth}
                position={[0.215, 0.13, 0.05]}
                rotation={[0, 0, 0.12]}
            />
            <group ref={head} position-y={0.42}>
                <mesh geometry={parts.head} material={cloth} />
                <mesh
                    ref={jaw}
                    geometry={parts.jaw}
                    material={cloth}
                    position={[0, 0.03, 0.14]}
                />
                <mesh
                    ref={crest}
                    geometry={parts.crest}
                    material={cloth}
                    position={[0, 0.22, -0.02]}
                />
            </group>
        </group>
    );
}
