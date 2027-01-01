import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { Person, type Neighbour } from '../../components/neighbour';
import type { StreetState } from '../../engine/state';
import { gates, people } from '../data/map';
import type { NamRun } from '../engine/run';

/** Seconds that somebody stays behind the wrong gate. */
const PEEPS = 3.6;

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

export function Neighbours({ street }: { street: StreetState<NamRun> }) {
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
