import { useFrame } from '@react-three/fiber';
import { useRef, useState, type ReactNode } from 'react';
import type { Group, Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { HIP, SHOULDER } from '@/features/town/engine/body';
import { ease } from '@/features/town/engine/player';
import type { StreetState } from '../../../street/engine/state';
import type { Act, FolkId, WithFolk } from './folk';
import { buildFolk } from './models';

/** People are a little taller than the company in the alley. */
const TALL = 1.12;
type Arms = readonly [
    left: readonly [number, number],
    right: readonly [number, number],
];
/** Around x (negative is to the front) and z, for each arm. `t` is the time. */
const ARMS: Record<Act, (t: number) => Arms> = {
    stand: () => [
        [0, -0.14],
        [0, 0.14],
    ],
    guitar: (t) => [
        [-1.15, -0.55],
        [-0.85 + Math.sin(t * 9) * 0.22, -0.35],
    ],
    stir: (t) => [
        [-0.3, -0.25],
        [-1.25 + Math.sin(t * 4) * 0.16, -0.1 + Math.cos(t * 4) * 0.2],
    ],
    ears: () => [
        [0, -2.5],
        [0, 2.5],
    ],
    carry: () => [
        [-1.25, 0.12],
        [-1.25, -0.12],
    ],
    cover: (t) => [
        [-2.7, -0.25 + Math.sin(t * 2) * 0.05],
        [-2.7, 0.25 - Math.sin(t * 2) * 0.05],
    ],
    point: () => [
        [0, -0.14],
        [-1.45, -0.25],
    ],
    hold: (t) => [
        [-2.75, 0.2 + Math.sin(t * 3) * 0.04],
        [-2.75, -0.2 - Math.sin(t * 3) * 0.04],
    ],
    dance: (t) => [
        [-2.2 + Math.sin(t * 7) * 0.7, -0.6],
        [-2.2 - Math.sin(t * 7) * 0.7, 0.6],
    ],
    shake: () => [
        [-0.5, -0.5],
        [-0.5, 0.5],
    ],
};

/** One of the people, doing what the chapter says. `head` and `hands` go with those. */
export function Folk({
    street,
    who,
    head: onHead,
    hands,
}: {
    street: StreetState<WithFolk>;
    who: FolkId;
    head?: ReactNode;
    hands?: ReactNode;
}) {
    const [parts] = useState(() => buildFolk(who));
    const root = useRef<Group>(null);
    const top = useRef<Group>(null);
    const head = useRef<Group>(null);
    const limbs = useRef<(Mesh | null)[]>([]);
    const shade = useRef<Mesh>(null);
    useFrame(({ clock }, dt) => {
        const own = street.run.folks[who];
        if (!root.current || !top.current || !head.current || !shade.current)
            return;
        const here = !!own && !own.away;
        root.current.visible = shade.current.visible = here;
        if (!own || !here) return;
        const time = street.calm ? 0 : clock.elapsedTime;
        const { x, y, z, face, air, seat, stride, pace, run } = own;
        const low = seat === undefined ? 0 : seat - HIP * TALL + 0.06;
        const dances = own.act === 'dance';
        const hop = dances ? Math.abs(Math.sin(time * 7)) * 0.16 : 0;
        root.current.position.set(x, y + air + low + hop, z);
        root.current.rotation.y =
            face + (dances ? Math.sin(time * 3.5) * 0.6 : 0);
        shade.current.position.set(x, y + 0.03, z);
        top.current.scale.y = 1 + Math.sin(time * 2.1) * 0.012;
        top.current.rotation.x = pace * (run ? 0.22 : 0.06);
        top.current.position.y = Math.abs(Math.cos(stride)) * 0.04 * pace;
        const swing = Math.sin(stride) * pace * (run ? 1 : 0.6);
        const talks = street.speaks(who);
        const [left, right] = ARMS[own.act](time);
        const [armLeft, armRight, legLeft, legRight] = limbs.current;
        const free = own.act === 'stand';
        const k = street.calm ? 1 : ease(12, dt);
        for (const [arm, [ax, az], side] of [
            [armLeft, left, -1],
            [armRight, right, 1],
        ] as const) {
            if (!arm) continue;
            const wave = talks && free && side > 0;
            const tx = free
                ? swing * side + (wave ? -1.1 + Math.sin(time * 7) * 0.25 : 0)
                : ax;
            arm.rotation.x += (tx - arm.rotation.x) * k;
            arm.rotation.z += ((wave ? 0.45 : az) - arm.rotation.z) * k;
        }
        for (const [leg, side] of [
            [legLeft, 1],
            [legRight, -1],
        ] as const)
            leg?.rotation.set(seat === undefined ? swing * side : -1.35, 0, 0);
        head.current.rotation.y =
            own.act === 'shake'
                ? Math.sin(time * 9) * 0.5
                : talks
                  ? 0
                  : Math.sin(time * 0.5 + x) * 0.22;
        head.current.rotation.x = talks ? Math.sin(time * 8) * 0.06 : 0;
        street.setHead(who, {
            x,
            y: y + air + low + 1.02 * TALL,
            z,
            seen: true,
        });
    });
    const { cloth } = street.materials;
    return (
        <>
            <group ref={root} scale={TALL}>
                {[-1, 1].map((side, i) => (
                    <mesh
                        key={side}
                        ref={(mesh) => {
                            limbs.current[i + 2] = mesh;
                        }}
                        geometry={parts.leg}
                        material={cloth}
                        position={[side * 0.09, HIP, 0]}
                    />
                ))}
                <group ref={top}>
                    <mesh geometry={parts.torso} material={cloth} />
                    <mesh geometry={parts.shirt} material={cloth} />
                    {[-1, 1].map((side, i) => (
                        <mesh
                            key={side}
                            ref={(mesh) => {
                                limbs.current[i] = mesh;
                            }}
                            geometry={parts.arm}
                            material={cloth}
                            position={[side * 0.2, SHOULDER - 0.04, 0]}
                        />
                    ))}
                    {hands}
                    <group ref={head} position-y={SHOULDER}>
                        <mesh geometry={parts.head} material={cloth} />
                        <mesh geometry={parts.hat} material={cloth} />
                        {onHead}
                    </group>
                </group>
            </group>
            <Disc ref={shade} scale={1.1} />
        </>
    );
}
