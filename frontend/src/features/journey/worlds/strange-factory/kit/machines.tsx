/** What moves in the halls: belts that roll, and the yellow arms over them. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MathUtils, type Group, type Mesh } from 'three';
import { ease } from '@/features/town/engine/player';
import type { StreetState } from '../../../street/engine/state';
import { BELT } from '../place/parts';
import { ARM, buildArm, buildSlats, PITCH } from './things';

type Props = { street: StreetState };

/** Rolls from `x0` to `x1`. `went` is how far it has gone, in metres; less than before is backwards. */
export function Belt({
    street,
    x0,
    x1,
    z,
    went,
}: Props & { x0: number; x1: number; z: number; went: () => number }) {
    const [slats] = useState(() => buildSlats(x1 - x0 - PITCH, BELT.w));
    const mesh = useRef<Mesh>(null);
    useFrame(() => {
        const by = went();
        mesh.current?.position.setX(x0 + (((by % PITCH) + PITCH) % PITCH));
    });
    return (
        <mesh
            ref={mesh}
            geometry={slats}
            material={street.materials.cloth}
            position={[x0, BELT.y, z]}
        />
    );
}

/** Reaches over its belt and does something silly, or folds itself away. */
export function Arm({
    street,
    x,
    z,
    face = 0,
    seed = 0,
    works,
}: Props & {
    x: number;
    z: number;
    face?: number;
    seed?: number;
    works: () => boolean;
}) {
    const [parts] = useState(buildArm);
    const root = useRef<Group>(null);
    const upper = useRef<Group>(null);
    const lower = useRef<Group>(null);
    const on = useRef(1);
    useFrame(({ clock }, dt) => {
        if (!root.current || !upper.current || !lower.current) return;
        const time = street.calm ? 0 : clock.elapsedTime * 1.4 + seed * 1.7;
        on.current = MathUtils.lerp(
            on.current,
            Number(works()),
            street.calm ? 1 : ease(3, dt),
        );
        const k = on.current;
        root.current.rotation.y = face + Math.sin(time * 0.7) * 0.5 * k;
        upper.current.rotation.x =
            (0.45 + Math.sin(time) * 0.28) * k - 0.35 * (1 - k);
        lower.current.rotation.x =
            (1.35 + Math.sin(time * 1.9) * 0.35) * k + 2.75 * (1 - k);
    });
    const { cloth } = street.materials;
    return (
        <group ref={root} position={[x, 0, z]}>
            <mesh geometry={parts.base} material={cloth} />
            <group ref={upper} position-y={ARM.base}>
                <mesh geometry={parts.upper} material={cloth} />
                <group ref={lower} position-y={ARM.upper}>
                    <mesh geometry={parts.lower} material={cloth} />
                </group>
            </group>
        </group>
    );
}
