import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MathUtils, Vector3, type Group as Object3 } from 'three';
import type { Box } from '@/features/town/engine/walk';
import { ease } from '@/features/town/engine/player';
import { signFamily } from '@/features/town/fonts';
import { toPlace, toZones } from '@/features/town/kit/assemble';
import type { Group, Room } from '../chapter';
import { blocks } from '../engine/camera';
import type { StreetState } from '../engine/state';

/** How much stays of something that would hide you. */
const LOW = 0.12;

function build(group: Group) {
    const { list } = group;
    const boxes = toPlace(
        [
            ...list,
            // `toPlace` wants ground to measure.
            { piece: 'floor', at: [0, 0], options: { w: 1, d: 1 } },
        ],
        // Only the walls matter here.
        { x: 0, z: 0, face: 0, yaw: 0 },
    ).boxes;
    return { ...group, boxes, zones: toZones(list, signFamily) };
}

/** Everything that stands still. What comes between you and the camera sinks into the ground. */
export function Blocks({ street }: { street: StreetState }) {
    const { materials, run, map } = street;
    const [built] = useState(() => map.groups.map(build));
    const refs = useRef<(Object3 | null)[]>([]);
    useFrame(({ camera }, dt) => {
        const { you } = run.walk;
        const talk = run.shot?.talk;
        let room: Room | undefined;
        const heads = [0.35, 0.95].map(
            (y) => new Vector3(you.x, you.y + y, you.z),
        );
        if (talk) heads.push(new Vector3(talk.x, 1.2, talk.z));
        built.forEach(({ key, boxes, sinks, flat }, i) => {
            const group = refs.current[i];
            if (!group || key === 'always') return;
            const hides =
                street.scene === 'play' &&
                (sinks?.(you) ||
                    boxes.some((box: Box) =>
                        heads.some((head) =>
                            blocks(box, head, camera.position),
                        ),
                    ));
            if (hides) room ??= map.rooms.find(({ front }) => front === key);
            group.scale.y = MathUtils.lerp(
                group.scale.y,
                hides ? LOW : 1,
                street.calm ? 1 : ease(hides ? 14 : 6, dt),
            );
            // Low walls are fine, but this would lie on the floor and hide your feet.
            if (flat) group.visible = group.scale.y > 0.5;
        });
        street.openRoom(room);
    });
    return built.map(({ key, zones }, i) => (
        <group
            key={key}
            ref={(group) => {
                refs.current[i] = group;
            }}
        >
            {zones.map(({ inked, glow, ticks, pools, signs }) => (
                <group key={inked.id}>
                    <mesh
                        geometry={inked}
                        material={materials.toon}
                        castShadow
                        receiveShadow
                    />
                    <mesh geometry={glow} material={materials.glow} />
                    <mesh
                        geometry={ticks}
                        material={materials.flat}
                        layers={1}
                    />
                    <mesh
                        geometry={pools}
                        material={materials.pool}
                        layers={1}
                    />
                    {signs.map(({ geometry, map }) => (
                        <mesh key={geometry.id} geometry={geometry}>
                            <meshToonMaterial
                                map={map}
                                gradientMap={materials.ramp}
                            />
                        </mesh>
                    ))}
                </group>
            ))}
        </group>
    ));
}
