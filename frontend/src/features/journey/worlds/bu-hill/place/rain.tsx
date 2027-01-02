import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    BoxGeometry,
    InstancedMesh as Instanced,
    MeshBasicMaterial,
    Object3D,
    PlaneGeometry,
    type Mesh,
} from 'three';
import type { StreetState } from '../../../street/engine/state';

const DROPS = 420;
/** Around Bu, in metres. */
const WIDE = { x: 22, y: 8.5, z: 17 };
const wrap = (value: number, by: number) => ((value % by) + by) % by;

/** Rain that has come only so far: nothing falls to the east of `front`. */
export function ClimbingRain({
    street,
    front,
    dry,
}: {
    street: StreetState;
    front: () => number;
    /** Under a roof, no drop falls. */
    dry: (x: number, z: number) => boolean;
}) {
    const drops = useRef<Instanced>(null);
    const veil = useRef<Mesh>(null);
    const [parts] = useState(() => ({
        drop: new BoxGeometry(0.018, 0.5, 0.018),
        ink: new MeshBasicMaterial({
            color: '#5f86c9',
            transparent: true,
            opacity: 0.8,
            depthWrite: false,
        }),
        veil: new PlaneGeometry(9, 26).rotateX(-Math.PI / 2),
        shade: new MeshBasicMaterial({
            color: '#4a5a9a',
            transparent: true,
            opacity: 0.13,
            depthWrite: false,
            depthTest: false,
        }),
        seeds: Array.from({ length: DROPS }, (_, i) => {
            const of = (k: number) =>
                Math.abs(Math.sin(i * k) * 43758.5453) % 1;
            return [
                of(12.9898),
                of(78.233),
                of(37.719),
                0.8 + of(4.14) * 0.5,
            ] as const;
        }),
        one: new Object3D(),
    }));
    useFrame(({ clock }) => {
        const own = drops.current;
        if (!own || !veil.current) return;
        const { you } = street.run.walk;
        const end = front();
        const time = street.calm ? 0.3 : clock.elapsedTime;
        own.visible = end > you.x - WIDE.x / 2;
        veil.current.visible = own.visible && end < you.x + WIDE.x / 2 + 4;
        veil.current.position.set(end - 4.5, you.y + 0.1, 0);
        if (!own.visible) return;
        const { one, seeds } = parts;
        seeds.forEach(([a, b, c, quick], i) => {
            const x = you.x + wrap(a * WIDE.x - you.x, WIDE.x) - WIDE.x / 2;
            const z = you.z + wrap(c * WIDE.z - you.z, WIDE.z) - WIDE.z / 2;
            const y = you.y - 0.4 + wrap(b * WIDE.y - time * 9 * quick, WIDE.y);
            // A soft edge, so that it looks like a shower and not like a wall
            const falls = x < end - a * 2.5 && !dry(x, z);
            one.position.set(x, y, z);
            one.scale.setScalar(falls ? 1 : 0);
            one.rotation.z = 0.12;
            one.updateMatrix();
            own.setMatrixAt(i, one.matrix);
        });
        own.instanceMatrix.needsUpdate = true;
    });
    return (
        <>
            <instancedMesh
                ref={drops}
                args={[parts.drop, parts.ink, DROPS]}
                frustumCulled={false}
                layers={1}
            />
            <mesh
                ref={veil}
                geometry={parts.veil}
                material={parts.shade}
                layers={1}
            />
        </>
    );
}
