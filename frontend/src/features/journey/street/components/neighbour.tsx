import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { ConeGeometry, type Group } from 'three';
import {
    buildBody,
    HIP,
    SHOULDER,
    type Look,
} from '@/features/town/engine/body';
import { C } from '@/features/town/engine/palette';
import type { Who } from '../../data/types';
import { make } from '../engine/models';
import type { StreetState } from '../engine/state';

const LOOKS = {
    vendor: {
        top: C.cream,
        collar: C.sun,
        legs: C.blue,
        shoes: C.wood,
        skin: '#f0b98f',
        hair: C.ink,
        skirt: '#d8453f',
    },
    auntie: {
        top: '#b86bb0',
        collar: C.blush,
        legs: '#7a4a86',
        shoes: C.pink,
        skin: '#f3c19d',
        hair: '#5b3a4e',
        curls: true,
        plain: true,
    },
    uncle: {
        top: '#e6e0f2',
        collar: '#e6e0f2',
        legs: C.teal,
        shoes: C.wood,
        skin: '#e0a67f',
        hair: '#e9e2ee',
        short: true,
        glasses: true,
    },
} satisfies Partial<Record<Who, Look>>;
export type Neighbour = keyof typeof LOOKS;
/** Stands there, breathes, and waves an arm while calling. */
export function Person({
    street,
    who,
    look,
    hat,
    waves = true,
}: {
    street: StreetState;
    hat?: 'cone' | 'umbrella';
    waves?: boolean;
} & (
    | { who: Neighbour; look?: undefined }
    /** Somebody of your own chapter. */
    | { who: Who; look: Look }
)) {
    const [parts] = useState(() => buildBody(look ?? LOOKS[who]));
    const [extra] = useState(() =>
        make((b) => {
            if (hat === 'cone')
                b.add(new ConeGeometry(0.42, 0.26, 18), C.butter, {
                    pos: [0, 0.47, 0],
                });
            if (hat === 'umbrella') {
                b.add(new ConeGeometry(0.72, 0.3, 9), '#e0608f', {
                    pos: [0.1, 0.84, -0.22],
                    rot: [-0.55, 0, 0],
                });
                b.cyl(0.015, 0.015, 0.9, C.ink, 0.27, -0.1, 0.05);
            }
            if (!hat) b.cyl(0.24, 0.27, 0.13, '#d8453f', 0, 0.36, -0.03);
        }),
    );
    const top = useRef<Group>(null);
    const arm = useRef<Group>(null);
    const head = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!top.current || !arm.current || !head.current) return;
        const time = street.calm ? 0 : clock.elapsedTime;
        const calls = waves && street.speaks(who);
        top.current.scale.y = 1 + Math.sin(time * 2.1) * 0.012;
        arm.current.rotation.z = calls ? 2.5 + Math.sin(time * 9) * 0.35 : 0.14;
        head.current.rotation.y = calls ? 0 : Math.sin(time * 0.5) * 0.3;
        head.current.position.y =
            SHOULDER + (calls ? Math.abs(Math.sin(time * 9)) * 0.03 : 0);
    });
    const { cloth } = street.materials;
    return (
        <group scale={1.12}>
            {[-1, 1].map((side) => (
                <mesh
                    key={side}
                    geometry={parts.leg}
                    material={cloth}
                    position={[side * 0.09, HIP, 0]}
                />
            ))}
            <group ref={top}>
                <mesh geometry={parts.torso} material={cloth} />
                <mesh
                    geometry={parts.arm}
                    material={cloth}
                    position={[-0.2, SHOULDER - 0.04, 0]}
                    rotation-z={-0.14}
                />
                <group ref={arm} position={[0.2, SHOULDER - 0.04, 0]}>
                    <mesh geometry={parts.arm} material={cloth} />
                </group>
                <group ref={head} position-y={SHOULDER}>
                    <mesh geometry={parts.head} material={cloth} />
                    <mesh geometry={extra} material={cloth} />
                </group>
            </group>
        </group>
    );
}
