/** Water that rises and falls, with light on it that drifts away. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group } from 'three';
import { createRandom } from '@/features/town/engine/random';
import { make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import type { Area } from '../../../street/logic/spot';
import { WATER } from './parts';

/** Metres after which the light on it looks the same again. */
const AGAIN = 6;

export function Water({
    street,
    area: [x0, x1, z0, z1],
    level,
}: {
    street: StreetState<never>;
    area: Area;
    /** Its height, read in every frame. */
    level: () => number;
}) {
    const all = useRef<Group>(null);
    const light = useRef<Group>(null);
    const [shapes] = useState(() => ({
        water: make((b) => {
            b.box(
                x1 - x0,
                0.02,
                z1 - z0 - 0.1,
                WATER,
                (x0 + x1) / 2,
                -0.02,
                (z0 + z1) / 2,
                { id: 0 },
            );
        }),
        light: make((b) => {
            const random = createRandom(Math.round(x0 - z0));
            for (let z = z0 + 0.5; z < z1 - 0.3; z += 0.62) {
                const at = random(0, AGAIN);
                const w = random(0.5, 1.5);
                for (let x = x0 - AGAIN + at; x < x1; x += AGAIN)
                    b.box(w, 0.004, 0.05, '#c9ecf5', x, 0.004, z);
            }
        }),
    }));
    useFrame(({ clock }) => {
        if (!all.current || !light.current) return;
        all.current.position.y = level();
        light.current.position.x = street.calm
            ? 0
            : (clock.elapsedTime * 0.55) % AGAIN;
    });
    const { toon, flat } = street.materials;
    return (
        <group ref={all}>
            <mesh geometry={shapes.water} material={toon} receiveShadow />
            <group ref={light}>
                <mesh geometry={shapes.light} material={flat} layers={1} />
            </group>
        </group>
    );
}
