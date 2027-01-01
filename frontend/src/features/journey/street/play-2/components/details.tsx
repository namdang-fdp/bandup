/** Small things that are only colour: pictures on paper and glass, and steam. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    InstancedMesh,
    Object3D,
    SphereGeometry,
    type BufferGeometry,
} from 'three';
import { movePoints, warp } from '@/features/town/engine/batch';
import { items, SHOP } from '../data/map';
import { picturesOf, type Pictures } from '../engine/pictures';
import type { NamRun } from '../engine/run';
import type { StreetState } from '../../engine/state';

type Props = { street: StreetState<NamRun> };

/** Just in front of the thing it belongs to. */
const FRONT = { clock: 0.039, map: 0.011, phone: 0.0145, slip: 0 };
export function Picture({ street, of }: Props & { of: keyof Pictures }) {
    const { map, shape } = picturesOf(street)[of];
    return (
        <mesh geometry={shape} position-z={FRONT[of]} layers={1}>
            <meshBasicMaterial map={map} color="#f3e6f2" />
        </mesh>
    );
}

/** On the wall behind the counter. They follow the bend of the wall. */
export function WallPictures({ street }: Props) {
    const { clock, map } = picturesOf(street);
    const [shapes] = useState(() => ({
        clock: movedTo(clock.shape, 2, items.clock.x, 1.825, 0.17),
        map: movedTo(map.shape, 3.29, items.map.x, 1.54, 0.17),
    }));
    useEffect(
        () => () => Object.values(shapes).forEach((shape) => shape.dispose()),
        [shapes],
    );
    return (['clock', 'map'] as const).map((of) => (
        <mesh key={of} geometry={shapes[of]} layers={1}>
            <meshToonMaterial
                map={picturesOf(street)[of].map}
                gradientMap={street.materials.ramp}
            />
        </mesh>
    ));
}
function movedTo(
    shape: BufferGeometry,
    size: number,
    x: number,
    y: number,
    z: number,
) {
    const moved = shape
        .clone()
        .scale(size, size, 1)
        .translate(x, y, SHOP[2] + z);
    movePoints(moved, warp);
    return moved;
}

/** Over the pot and the bowls of the noodle stall. */
const HOT = [
    [29.3, 1.45, -2.95],
    [29.3, 1.45, -2.95],
    [29.3, 1.45, -2.95],
    [26.35, 1.1, -2.77],
    [27.19, 1.1, -2.77],
    [28.03, 1.1, -2.77],
] as const;
const PUFFS = 3;
export function Steam({ street }: Props) {
    const mesh = useRef<InstancedMesh>(null);
    const [ball] = useState(() => new SphereGeometry(0.16, 12, 8));
    useFrame(({ clock }) => {
        if (!mesh.current) return;
        // The stall sinks when you are behind it.
        mesh.current.visible = street.run.you.z > -5;
        const at = new Object3D();
        const time = street.calm ? 0.4 : clock.elapsedTime;
        HOT.forEach(([x, y, z], i) => {
            for (let n = 0; n < PUFFS; n++) {
                const k = (time * 0.38 + n / PUFFS + i * 0.23) % 1;
                at.position.set(
                    x + Math.sin(k * 5 + i) * 0.07,
                    y + k * (i < 3 ? 0.8 : 0.45),
                    z,
                );
                at.scale.setScalar(
                    Math.sin(k * Math.PI) * (i < 3 ? 1.1 : 0.55) + 0.001,
                );
                at.updateMatrix();
                mesh.current!.setMatrixAt(i * PUFFS + n, at.matrix);
            }
        });
        mesh.current.instanceMatrix.needsUpdate = true;
    });
    return (
        <instancedMesh
            ref={mesh}
            args={[ball, undefined, HOT.length * PUFFS]}
            layers={1}
            frustumCulled={false}
        >
            <meshBasicMaterial
                color="#fff4e6"
                transparent
                opacity={0.22}
                depthWrite={false}
            />
        </instancedMesh>
    );
}
