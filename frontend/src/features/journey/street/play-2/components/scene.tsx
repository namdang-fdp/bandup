import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { Evening } from '../../components/evening';
import { drawCrates } from '../../components/obstacles';
import { Picture } from '../../components/picture';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import { crates, SLIP } from '../data/map';
import { picturesOf } from '../engine/pictures';
import type { NamRun } from '../engine/run';
import { Items } from './items';
import { Nam } from './nam';
import { Neighbours, ranPast } from './neighbours';
import { Night } from './night';

type Props = { street: StreetState<NamRun> };

function Things({ street }: Props) {
    const first = useRef<Mesh>(null);
    const slip = useRef<Group>(null);
    const { run, materials } = street;
    const [fallen] = useState(() => make((b) => drawCrates(crates[0], b)));
    useFrame(({ clock }) => {
        if (!first.current || !slip.current) return;
        first.current.visible = run.fleeing;
        slip.current.visible = !run.mission.slip;
        slip.current.rotation.y =
            0.4 + (street.calm ? 0 : Math.sin(clock.elapsedTime * 5) * 0.08);
    });
    return (
        <>
            <mesh ref={first} geometry={fallen} material={materials.toon} />
            <group ref={slip} position={[SLIP.x, 0.045, SLIP.z]}>
                <group rotation-x={-Math.PI / 2}>
                    <Picture of={picturesOf(street).slip} />
                </group>
            </group>
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    return (
        <>
            <Evening
                street={street}
                open={(door) =>
                    ({
                        shop: run.mission.segment !== 'trail',
                        backDoor: run.fleeing && run.doorOpen,
                        plaza: run.fleeing,
                    })[door]
                }
                away={(who) => who === 'vendor' && ranPast(run)}
            />
            <Nam street={street} />
            <Neighbours street={street} />
            <Items street={street} />
            <Things street={street} />
            <Night street={street} />
        </>
    );
}
