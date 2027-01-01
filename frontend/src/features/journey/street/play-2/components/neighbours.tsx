import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { Person, type Neighbour } from '../../components/neighbour';
import type { StreetState } from '../../engine/state';
import { gates } from '../../data/street';
import { BEHIND } from '../data/map';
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

/** There is one noodle seller: she turns round when he runs past behind her. */
export const ranPast = ({ fleeing, mission }: NamRun) =>
    fleeing && mission.fork < 2;

export function Neighbours({ street }: { street: StreetState<NamRun> }) {
    const behind = useRef<Group>(null);
    useFrame(() => {
        if (behind.current) behind.current.visible = ranPast(street.run);
    });
    return (
        <>
            <group
                ref={behind}
                position={[BEHIND.x, 0, BEHIND.z]}
                rotation-y={BEHIND.face}
            >
                <Person street={street} who="vendor" />
            </group>
            <Peeps street={street} id="flowers" who="auntie" />
            <Peeps street={street} id="green" who="uncle" />
        </>
    );
}
