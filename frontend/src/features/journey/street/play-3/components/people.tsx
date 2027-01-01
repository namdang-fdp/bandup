import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group } from 'three';
import { buildBody, HIP, SHOULDER } from '@/features/town/engine/body';
import { Person as Neighbour } from '../../components/neighbour';
import { Suspect } from '../../components/suspect';
import type { StreetState } from '../../engine/state';
import { away } from '../../logic/spot';
import { people } from '../data/map';
import { extraOf, LOOKS, type Local } from '../engine/models';
import type { StreetRun } from '../engine/run';

type Props = { street: StreetState<StreetRun> };

/** As big as the others on the street. */
const SIZE = 1.12;
/** The middle of their heads. */
const HEAD = (SHOULDER + 0.2) * SIZE;

/** Lan, and two who are only asked by mistake. Lan nods to the music until you come near. */
function LocalPerson({ street, who }: Props & { who: Local }) {
    const [parts] = useState(() => buildBody(LOOKS[who]));
    const [extra] = useState(() => extraOf(who));
    const root = useRef<Group>(null);
    const head = useRef<Group>(null);
    const arm = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!root.current || !head.current || !arm.current) return;
        const { run, calm } = street;
        const time = calm ? 0 : clock.elapsedTime;
        const at = people[who];
        const near = away(run.you, at) < 3.2;
        const talks = who === 'lan' && street.speaks(who);
        const one = who === 'lan' ? run.cast.lan : undefined;
        root.current.rotation.y = one?.face ?? at.face;
        root.current.position.y = one?.air ?? 0;
        const beat = who === 'lan' && !near ? Math.sin(time * 7) : 0;
        head.current.rotation.set(
            -0.16 + beat * 0.14 + (talks ? Math.sin(time * 9) * 0.05 : 0),
            who === 'lan' ? 0 : Math.sin(time * 0.5) * 0.3,
            0,
        );
        arm.current.rotation.z = talks ? 0.9 + Math.sin(time * 6) * 0.2 : 0.14;
        root.current.scale.y = SIZE * (1 + Math.sin(time * 2.1) * 0.012);
        if (who === 'lan')
            street.setHead('lan', {
                x: at.x,
                y: HEAD + (one?.air ?? 0),
                z: at.z,
                seen: true,
            });
    });
    const { cloth } = street.materials;
    return (
        <group
            ref={root}
            position={[people[who].x, 0, people[who].z]}
            scale={SIZE}
        >
            {[-1, 1].map((side) => (
                <mesh
                    key={side}
                    geometry={parts.leg}
                    material={cloth}
                    position={[side * 0.09, HIP, 0]}
                />
            ))}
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
    );
}

/** They stand on the street itself tonight, and talk to you. */
const OLD = { auntie: 'umbrella', uncle: 'cone', vendor: undefined } as const;

export function People({ street }: Props) {
    const { run } = street;
    useFrame(() => {
        for (const who of Object.keys(OLD) as (keyof typeof OLD)[]) {
            const { x, z } = people[who];
            street.setHead(who, {
                x,
                y: HEAD,
                z,
                seen: away(run.you, people[who]) < 9,
            });
        }
    });
    return (
        <>
            <Suspect
                street={street}
                who="hoa"
                at={() => run.cast.hoa}
                mood={() => (run.angry === 'hoa' ? 'surprised' : 'chatty')}
            />
            <Suspect
                street={street}
                who="tu"
                at={() => run.cast.tu}
                mood={() => 'proud'}
            />
            {(Object.keys(LOOKS) as Local[]).map((who) => (
                <LocalPerson key={who} street={street} who={who} />
            ))}
            {(['auntie', 'uncle'] as const).map((who) => (
                <group
                    key={who}
                    position={[people[who].x, 0, people[who].z]}
                    rotation-y={people[who].face}
                >
                    <Neighbour street={street} who={who} hat={OLD[who]} />
                </group>
            ))}
        </>
    );
}
