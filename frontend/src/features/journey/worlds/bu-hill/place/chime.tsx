import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group } from 'three';
import { C } from '@/features/town/engine/palette';
import { make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { FUN, funOf } from './fun';
import { Cat } from './things';

/** Linh's wind chime, and Muc on the road. Both move when you touch them. */
export function Fun({
    street,
    cat = true,
}: {
    street: StreetState;
    cat?: boolean;
}) {
    const chime = useRef<Group>(null);
    const [geometry] = useState(() =>
        make((b) => {
            b.cyl(0.15, 0.15, 0.03, C.wood, 0, 0.44, 0);
            b.box(0.012, 0.3, 0.012, C.ink, 0, 0.46, 0);
            [C.teal, C.sun, C.pink, C.teal, C.sun].forEach((color, i) => {
                const a = (i / 5) * Math.PI * 2;
                b.cyl(
                    0.022,
                    0.022,
                    0.3 + (i % 3) * 0.07,
                    color,
                    Math.sin(a) * 0.11,
                    0.12 - (i % 3) * 0.05,
                    Math.cos(a) * 0.11,
                    { sides: 8 },
                );
            });
        }),
    );
    useFrame(({ clock }) => {
        if (!chime.current) return;
        const push = Math.max(0, 1 - street.since('chime') / 3);
        const wind = street.calm ? 0 : Math.sin(clock.elapsedTime * 1.7) * 0.04;
        chime.current.rotation.z =
            wind + Math.sin(clock.elapsedTime * 8) * 0.4 * push;
    });
    const { x, y, z } = FUN[0];
    const muc = funOf('muc');
    return (
        <>
            <group ref={chime} position={[x, y, z]}>
                <mesh geometry={geometry} material={street.materials.toon} />
            </group>
            {cat && (
                <Cat
                    street={street}
                    at={() => ({
                        ...muc,
                        face: 0.4,
                        act: street.since('muc') < 2.5 ? 'lick' : 'sit',
                    })}
                />
            )}
        </>
    );
}
