import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    BufferAttribute,
    BufferGeometry,
    MeshBasicMaterial,
    type Group,
    type LineSegments,
} from 'three';
import { Disc } from '@/features/town/components/disc';
import { createRandom } from '@/features/town/engine/random';
import { Evening } from '../../components/evening';
import { Picture } from '../../components/picture';
import type { StreetState } from '../../engine/state';
import { CARD, POSTER, SIGN, slots } from '../data/map';
import { buildCard, buildShadow, buildSign } from '../engine/models';
import { picturesOf } from '../engine/pictures';
import type { StreetRun } from '../engine/run';
import { People } from './people';

type Props = { street: StreetState<StreetRun> };

/** They run, they paste, they laugh. Nobody ever sees who it is. */
function Shadow({ street }: Props) {
    const { run, calm } = street;
    const [parts] = useState(buildShadow);
    const [dark] = useState(() => {
        const material = new MeshBasicMaterial({ color: '#140c26' });
        street.onDispose(() => material.dispose());
        return material;
    });
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const legs = useRef<(Group | null)[]>([]);
    const tail = useRef<(Group | null)[]>([]);
    useFrame(({ clock }) => {
        if (!root.current || !rig.current) return;
        const { shadow } = run;
        root.current.visible = run.isOut;
        root.current.position.set(shadow.x, shadow.air + 0.02, shadow.z);
        // With the back to you, also while they wait
        root.current.rotation.y = shadow.face + (shadow.waits ? Math.PI : 0);
        const swing = Math.sin(shadow.stride) * shadow.pace;
        rig.current.rotation.x = 0.28 * shadow.pace;
        rig.current.position.y =
            Math.abs(Math.cos(shadow.stride)) * 0.08 * shadow.pace;
        legs.current.forEach(
            (leg, i) => leg && (leg.rotation.x = i ? -swing : swing),
        );
        const time = calm ? 0 : clock.elapsedTime;
        tail.current.forEach((joint, i) => {
            if (!joint) return;
            joint.rotation.set(
                i ? 0.16 : 0.25 + 0.3 * shadow.pace,
                Math.sin(time * 5 - i * 0.8) * 0.28,
                0,
            );
        });
    });
    const hang = (i: number): React.ReactNode =>
        parts.tail[i] && (
            <group
                ref={(joint) => {
                    tail.current[i] = joint;
                }}
                position={i ? [0, 0, -0.27] : [0, 0.42, -0.2]}
            >
                <mesh geometry={parts.tail[i]} material={dark} />
                {hang(i + 1)}
            </group>
        );
    return (
        <group ref={root} visible={false}>
            <group ref={rig}>
                <mesh geometry={parts.body} material={dark} />
                {hang(0)}
            </group>
            {[-1, 1].map((side, i) => (
                <group
                    key={side}
                    ref={(leg) => {
                        legs.current[i] = leg;
                    }}
                    position={[side * 0.11, 0.33, 0]}
                >
                    <mesh geometry={parts.leg} material={dark} />
                </group>
            ))}
            <Disc />
        </group>
    );
}

/** Papers on the wall, and how they come off. */
function Papers({ street }: Props) {
    const { run, calm } = street;
    const { paper, ghost } = picturesOf(street);
    const all = useRef<Record<string, Group | null>>({});
    const gone = useRef<Record<string, number>>({});
    useFrame((_, dt) => {
        for (const [name, group] of Object.entries(all.current)) {
            if (!group) continue;
            const [stretch, slot] = name.split('.').map(Number);
            const poster = run.mission.posters.find(
                (each) => each.stretch === stretch && each.slot === slot,
            );
            if (!poster || !run.isUp(poster)) {
                group.visible = false;
                continue;
            }
            const { torn } = poster;
            if (torn) gone.current[name] = (gone.current[name] ?? 0) + dt;
            const fall = gone.current[name] ?? 0;
            group.visible = !torn || (!calm && fall < 0.8);
            group.position.y = 1.08 - fall * 1.25;
            group.rotation.z = (slot % 2 ? 0.07 : -0.06) + fall * 2.2;
        }
    });
    return (
        <>
            {slots.flatMap((spots, stretch) =>
                spots.map(({ x, z }, slot) => (
                    <group
                        key={`${stretch}.${slot}`}
                        ref={(group) => {
                            all.current[`${stretch}.${slot}`] = group;
                        }}
                        position={[x, 1.08, z + 0.02]}
                        visible={false}
                    >
                        <Picture of={paper} />
                    </group>
                )),
            )}
            <group position={[POSTER.x, POSTER.y, POSTER.z + 0.24]}>
                <Picture of={ghost} />
            </group>
        </>
    );
}

/** The sign flies off the roof. */
function Sign({ street }: Props) {
    const { run, calm } = street;
    const [shape] = useState(buildSign);
    const root = useRef<Group>(null);
    useFrame(() => {
        if (!root.current) return;
        const k = calm && run.sign ? 1 : run.sign;
        root.current.visible = k > 0;
        root.current.position.set(
            (SIGN[0] + SIGN[1]) / 2 + (1 - k) * 1.6,
            (1 - k * k) * 4,
            SIGN[3] - 0.2 - (1 - k) * 1.2,
        );
        root.current.rotation.set(0, 0, (1 - k) * -3.6);
    });
    return (
        <group ref={root} visible={false}>
            <mesh
                geometry={shape}
                material={street.materials.toon}
                castShadow
            />
        </group>
    );
}

function Card({ street }: Props) {
    const [shape] = useState(buildCard);
    const root = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!root.current) return;
        root.current.visible = street.run.stage === 'card';
        root.current.rotation.y =
            0.5 + (street.calm ? 0 : Math.sin(clock.elapsedTime * 3) * 0.06);
    });
    return (
        <group ref={root} position={[CARD.x, 0.03, CARD.z]} visible={false}>
            <mesh geometry={shape} material={street.materials.bright} />
        </group>
    );
}

/** While it pours: long streaks around you, on top of the rain that is always there. */
const STREAKS = 420;
const WIDE = 13;
function Pouring({ street }: Props) {
    const { run, calm } = street;
    const lines = useRef<LineSegments>(null);
    const [shape] = useState(() => {
        const random = createRandom(4);
        const at = new Float32Array(STREAKS * 6);
        for (let i = 0; i < STREAKS; i++) {
            const [x, y, z] = [
                (random() - 0.5) * 2 * WIDE,
                random() * 9,
                (random() - 0.5) * 14,
            ];
            at.set([x, y, z, x - 0.16, y + 1.5, z], i * 6);
        }
        const shape = new BufferGeometry();
        shape.setAttribute('position', new BufferAttribute(at, 3));
        street.onDispose(() => shape.dispose());
        return shape;
    });
    useFrame((_, dt) => {
        if (!lines.current) return;
        const { walk, mission } = run;
        lines.current.visible =
            !calm &&
            run.shower === 'pour' &&
            mission.met &&
            run.stage === 'carry';
        // Two heights of the same rain, so there is no beginning and no end
        const { position } = lines.current;
        position.x = walk.you.x;
        position.z = walk.you.z - 2;
        position.y = ((position.y - dt * 21) % 4) - 0;
    });
    return (
        <lineSegments
            ref={lines}
            geometry={shape}
            layers={1}
            frustumCulled={false}
            visible={false}
        >
            <lineBasicMaterial
                color="#cfd6ff"
                transparent
                opacity={0.42}
                depthWrite={false}
            />
        </lineSegments>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    return (
        <>
            <Evening
                street={street}
                open={(door) => door === 'plaza' && run.mission.chase}
            />
            <People street={street} />
            <Sign street={street} />
            <Papers street={street} />
            <Shadow street={street} />
            <Card street={street} />
            <Pouring street={street} />
        </>
    );
}
