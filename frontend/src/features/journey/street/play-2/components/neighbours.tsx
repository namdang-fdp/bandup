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
import type { Who } from '../../../data/types';
import { gates, people } from '../data/map';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';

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
type Neighbour = keyof typeof LOOKS;
/** Seconds that somebody stays behind the wrong gate. */
const PEEPS = 3.6;

/** Stands there, breathes, and waves an arm while calling. */
function Person({
    street,
    who,
    hat,
    waves = true,
}: {
    street: StreetState;
    who: Neighbour;
    hat?: 'cone' | 'umbrella';
    waves?: boolean;
}) {
    const [parts] = useState(() => buildBody(LOOKS[who]));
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

/** Looks over the wrong gate, and is gone again. */
function Peeps({
    street,
    id,
    who,
}: {
    street: StreetState;
    id: 'flowers' | 'green';
    who: Neighbour;
}) {
    const group = useRef<Group>(null);
    useFrame(() => {
        if (!group.current) return;
        const since = street.since(id);
        const up = Math.min(1, since / 0.18, (PEEPS - since) / 0.25);
        group.current.visible = up > 0;
        group.current.position.y = 1.05 * Math.max(0, up) - 0.1;
    });
    return (
        <group ref={group} position={[gates[id].x, 0, gates[id].z - 0.55]}>
            <Person
                street={street}
                who={who}
                hat={who === 'uncle' ? 'cone' : 'umbrella'}
            />
        </group>
    );
}

export function Neighbours({ street }: { street: StreetState }) {
    const behind = useRef<Group>(null);
    const front = useRef<Group>(null);
    useFrame(() => {
        const { fleeing, mission } = street.run;
        // There is one of them: she turns round when he runs past behind her.
        const back = fleeing && mission.fork < 2;
        if (behind.current) behind.current.visible = back;
        if (front.current) front.current.visible = !back;
    });
    const spot = ({ x, z, face }: (typeof people)[keyof typeof people]) => ({
        position: [x, 0, z] as const,
        'rotation-y': face,
    });
    return (
        <>
            <group ref={front} {...spot(people.vendor)}>
                <Person street={street} who="vendor" />
            </group>
            <group ref={behind} {...spot(people.vendorBehind)}>
                <Person street={street} who="vendor" />
            </group>
            <group {...spot(people.auntie)}>
                <Person street={street} who="auntie" hat="umbrella" />
            </group>
            <group {...spot(people.uncle)}>
                <Person street={street} who="uncle" hat="cone" />
            </group>
            <Peeps street={street} id="flowers" who="auntie" />
            <Peeps street={street} id="green" who="uncle" />
        </>
    );
}
