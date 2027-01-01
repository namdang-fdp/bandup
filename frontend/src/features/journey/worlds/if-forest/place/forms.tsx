/** What Bu imagines: long legs, wings, petals, a goose, a tail. Only parts are added, Bu stays Bu. */
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { ConeGeometry, type Group, type Object3D } from 'three';
import { ease } from '@/features/town/engine/player';
import { newId } from '@/features/town/engine/batch';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';

export type FormId = 'tall' | 'wings' | 'flower' | 'goose' | 'tail' | 'light';
/** How high the long legs are. */
export const TALL = 1.15;

const build = () => ({
    tall: make((b) => {
        for (const side of [-1, 1]) {
            b.cyl(0.045, 0.045, TALL, '#f08a2e', side * 0.1, 0.08 - TALL, 0, {
                sides: 8,
            });
            b.add(ball(0.07, 10), '#f08a2e', {
                pos: [side * 0.1, 0.1 - TALL / 2, 0],
            });
            b.box(0.17, 0.04, 0.28, '#f08a2e', side * 0.1, 0.02 - TALL, 0.06);
        }
    }),
    /** One wing; the other one is its mirror. */
    wing: make((b) => {
        for (const [y, turn, long] of [
            [0.1, 0.35, 0.62],
            [-0.06, -0.25, 0.5],
        ])
            b.add(ball(1, 18), '#bfe8f2', {
                pos: [long * 0.95, y + turn * long * 0.8, 0],
                rot: [0, 0, turn],
                scale: [long, 0.15, 0.03],
            });
    }),
    flower: make((b) => {
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            b.add(ball(0.17, 12), i % 2 ? '#f2a3c0' : '#e0608f', {
                pos: [Math.sin(a) * 0.42, 0.25 + Math.cos(a) * 0.4, 0.06],
                rot: [0, 0, -a],
                scale: [0.72, 1.15, 0.3],
            });
        }
    }),
    leaves: make((b) => {
        for (const side of [-1, 1])
            b.add(ball(0.2, 12), '#5f9e6e', {
                pos: [side * 0.26, 0.18, 0],
                rot: [0, 0, side * -0.9],
                scale: [0.45, 1.1, 0.25],
            });
    }),
    beak: make((b) => {
        b.add(new ConeGeometry(0.1, 0.3, 12), '#f08a2e', {
            pos: [0, 0.17, 0.4],
            rot: [Math.PI / 2, 0, 0],
            scale: [1.2, 1, 0.6],
        });
    }),
    goose: make((b) => {
        const id = newId();
        b.add(ball(0.26, 18), '#fffaf7', {
            pos: [0, 0.27, -0.08],
            scale: [1, 0.85, 1.35],
            id,
        });
        for (const side of [-1, 1]) {
            b.add(ball(0.17, 14), '#f1e6ee', {
                pos: [side * 0.25, 0.3, -0.1],
                scale: [0.35, 0.75, 1.35],
            });
            b.box(0.15, 0.03, 0.22, '#f08a2e', side * 0.1, 0, 0.1);
        }
        for (const side of [-1, 0, 1])
            b.add(new ConeGeometry(0.07, 0.26, 8), '#fffaf7', {
                pos: [side * 0.07, 0.4, -0.46],
                rot: [-0.95, 0, side * -0.25],
            });
    }),
    tail: make((b) => {
        const id = newId();
        for (const [y, z, r] of [
            [0.2, -0.22, 0.1],
            [0.28, -0.38, 0.15],
            [0.48, -0.46, 0.18],
            [0.68, -0.42, 0.18],
            [0.84, -0.3, 0.14],
        ])
            b.add(ball(r, 14), '#b5493f', { pos: [0, y, z], id });
        b.add(ball(0.1, 12), '#f7c9a0', { pos: [0, 0.92, -0.2] });
    }),
    /** A dandelion to hang on. */
    light: make((b) => {
        b.cyl(0.018, 0.018, 0.8, '#5f9e6e', 0.3, 0.5, 0, { sides: 6 });
        for (let i = 0; i < 16; i++) {
            const a = i * 2.4;
            const y = 1 - (i / 15) * 2;
            const r = Math.sqrt(1 - y * y);
            b.add(ball(0.05, 7), '#fffaf7', {
                pos: [
                    0.3 + Math.sin(a) * r * 0.27,
                    1.5 + y * 0.27,
                    Math.cos(a) * r * 0.27,
                ],
            });
        }
        b.add(ball(0.17, 12), '#e6ddf0', { pos: [0.3, 1.5, 0] });
    }),
});

/** What goes on the whole of Bu, and where. */
const WHOLE: readonly { id: FormId; y: number; z: number }[] = [
    { id: 'tall', y: 0.06, z: 0 },
    { id: 'wings', y: 0.42, z: -0.14 },
    { id: 'goose', y: 0, z: 0 },
    { id: 'tail', y: 0, z: 0 },
    { id: 'light', y: 0, z: 0 },
    { id: 'flower', y: 0, z: 0 },
];

/** `now` is what Bu is, and how much of it: on the way out it gets smaller. */
export function Forms({
    street,
    now,
}: {
    street: StreetState<never>;
    now: () => { id: FormId; part: number } | undefined;
}) {
    const scene = useThree((three) => three.scene);
    const [on, setOn] = useState<{ bu: Object3D; head: Object3D }>();
    const [parts] = useState(build);
    const groups = useRef<Partial<Record<FormId, Group | null>>>({});
    const petals = useRef<Group>(null);
    const beak = useRef<Group>(null);
    const wings = useRef<(Group | null)[]>([]);
    const size = useRef(0);
    const last = useRef<FormId>(undefined);
    useFrame(({ clock }, dt) => {
        if (!on) {
            const bu = scene.getObjectByName('bu');
            const head = scene.getObjectByName('bu-head');
            if (bu && head) setOn({ bu, head });
            return;
        }
        const form = now();
        if (form) last.current = form.id;
        const to = form?.part ?? 0;
        size.current += (to - size.current) * ease(street.calm ? 99 : 9, dt);
        const k = size.current < 0.02 ? 0.001 : size.current;
        const show = (group: Object3D | null | undefined, id: FormId) => {
            if (!group) return;
            group.visible = last.current === id && k > 0.01;
            group.scale.setScalar(k);
        };
        for (const [id, group] of Object.entries(groups.current))
            show(group, id as FormId);
        show(petals.current, 'flower');
        show(beak.current, 'goose');
        // The legs grow out of Bu, whatever the rest does.
        groups.current.tall?.scale.set(1, k, 1);
        const time = street.calm ? 0 : clock.elapsedTime;
        wings.current.forEach((wing, i) => {
            if (wing)
                wing.rotation.y =
                    (i ? -1 : 1) * (0.3 + Math.sin(time * 26) * 0.45);
        });
        if (groups.current.tail)
            groups.current.tail.rotation.z = Math.sin(time * 3) * 0.12;
    });
    if (!on) return null;
    const { cloth } = street.materials;
    return (
        <>
            {createPortal(
                <>
                    {WHOLE.map(({ id, y, z }) => (
                        <group
                            key={id}
                            ref={(group) => {
                                groups.current[id] = group;
                            }}
                            position={[0, y, z]}
                        >
                            {id === 'wings' ? (
                                [1, -1].map((side, i) => (
                                    <group key={side} scale-x={side}>
                                        <group
                                            ref={(wing) => {
                                                wings.current[i] = wing;
                                            }}
                                        >
                                            <mesh
                                                geometry={parts.wing}
                                                material={cloth}
                                            />
                                        </group>
                                    </group>
                                ))
                            ) : (
                                <mesh
                                    geometry={
                                        id === 'flower'
                                            ? parts.leaves
                                            : parts[id]
                                    }
                                    material={cloth}
                                />
                            )}
                        </group>
                    ))}
                </>,
                on.bu,
            )}
            {createPortal(
                <>
                    <group ref={petals}>
                        <mesh geometry={parts.flower} material={cloth} />
                    </group>
                    <group ref={beak}>
                        <mesh geometry={parts.beak} material={cloth} />
                    </group>
                </>,
                on.head,
            )}
        </>
    );
}
