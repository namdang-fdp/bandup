import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group } from 'three';
import { ease } from '@/features/town/engine/player';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { LOOKS } from './hill';
import { DOOR, inRoom, type HouseId } from './spots';

const WIDE = DOOR.x1 - DOOR.x0;
/** The leaf in a door frame, hinged on its left. `open` is from 0 to 1; away while it says nothing. */
export function Door({
    street,
    house,
    open,
}: {
    street: StreetState;
    house: HouseId;
    open: () => number | undefined;
}) {
    const [leaf] = useState(() =>
        make((b) => {
            const { trim } = LOOKS[house];
            b.box(WIDE, 1.98, 0.07, trim, WIDE / 2, 0.02, 0);
            for (const y of [0.25, 1.1])
                b.box(WIDE - 0.4, 0.62, 0.09, '#fff4e6', WIDE / 2, y, 0);
            b.add(ball(0.05, 10), '#fbd452', {
                pos: [WIDE - 0.13, 1, 0.07],
            });
        }),
    );
    const group = useRef<Group>(null);
    const { x, y, z } = inRoom(house, DOOR.x0, -0.06);
    useFrame((_, dt) => {
        const own = group.current;
        if (!own) return;
        const to = open();
        own.visible = to !== undefined;
        if (to === undefined) return;
        const k = street.calm ? 1 : ease(to ? 7 : 16, dt);
        own.rotation.y += (to * 1.75 - own.rotation.y) * k;
    });
    return (
        <group ref={group} position={[x, y, z]}>
            <mesh geometry={leaf} material={street.materials.cloth} />
        </group>
    );
}
