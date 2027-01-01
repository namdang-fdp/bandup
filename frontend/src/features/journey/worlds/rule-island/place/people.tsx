import { useFrame } from '@react-three/fiber';
import { useRef, useState, type ReactNode } from 'react';
import { MathUtils, type Group, type Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { buildBody, COMPANY, HIP, SHOULDER } from '@/features/town/engine/body';
import type { Pose } from '../../../data/types';
import type { StreetState } from '../../../street/engine/state';
import { angle, away, wrap, type Spot } from '../../../street/logic/spot';
import type { Person } from '../../../street/engine/person';
import {
    buildIslander,
    buildSheep,
    JOINTS,
    usualOf,
    type Islander as Who,
} from './islanders';

/** What the arms and the body do besides walking. */
export type Gesture =
    /** Looks at both hands. */
    | 'hands'
    /** Holds something up in front. */
    | 'holds'
    | 'waves'
    | 'points'
    | 'drums'
    | 'cheers'
    | 'writes'
    | 'sits'
    | 'lies'
    /** Hands over the ears. */
    | 'ears';

const NEAR = 4;
/** Rotation of the left and the right arm. */
function armsOf(
    gesture: Gesture | undefined,
    time: number,
): [number, number][] | undefined {
    const beat = Math.sin(time * 9);
    switch (gesture) {
        case 'hands':
            return [
                [-1.35, 0.25],
                [-1.35, -0.25],
            ];
        case 'holds':
            return [
                [-0.1, -0.14],
                [-2.5, -0.1],
            ];
        case 'waves':
            return [
                [0, -0.14],
                [-2.7, 0.35 + beat * 0.3],
            ];
        case 'points':
            return [
                [0.1, -0.14],
                [-1.55, 0.1],
            ];
        case 'drums':
            return [
                [-1.5 + beat * 0.6, -0.1],
                [-1.5 - beat * 0.6, 0.1],
            ];
        case 'cheers':
            return [
                [-2.8, -0.3 - beat * 0.15],
                [-2.8, 0.3 + beat * 0.15],
            ];
        case 'writes':
            return [
                [-1, 0.35],
                [-1.25 + beat * 0.12, -0.3],
            ];
        case 'ears':
            return [
                [-2.5, -0.55],
                [-2.5, 0.55],
            ];
        default:
            return undefined;
    }
}

/**
 * Somebody of the island, where your rules say. The head tells the bubbles where it is, so draw each
 * of them once.
 */
export function Islander({
    street,
    who,
    at,
    mood,
    gesture,
    size = 1,
    hears = true,
    children,
}: {
    street: StreetState;
    who: Who;
    /** Read in every frame. Nothing: they are not there. */
    at: () => Person | undefined;
    mood?: () => Pose | undefined;
    gesture?: () => Gesture | undefined;
    size?: number;
    /** The head turns to Bu. */
    hears?: boolean;
    /** In the right hand. */
    children?: ReactNode;
}) {
    const [parts] = useState(() => buildIslander(who));
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Group | null)[]>([]);
    const faces = useRef<Partial<Record<Pose, Mesh | null>>>({});
    useFrame(({ clock }) => {
        if (!root.current || !rig.current || !head.current) return;
        const person = at();
        root.current.visible = !!person;
        if (shadow.current) shadow.current.visible = !!person;
        if (!person) {
            street.heads.delete(who);
            return;
        }
        const { x, y, z, air, face, stride, pace, run } = person;
        const time = street.calm ? 0 : clock.elapsedTime;
        const now = gesture?.();
        const wanted = mood?.() ?? usualOf[who];
        const pose = parts.faces[wanted] ? wanted : usualOf[who];
        const lies = now === 'lies';
        const sits = now === 'sits' || now === 'drums';
        root.current.position.set(x, y + 0.01 + air, z);
        root.current.rotation.set(
            lies ? -Math.PI / 2 : 0,
            lies ? 0 : face,
            0,
            'YXZ',
        );
        if (shadow.current) {
            shadow.current.visible = !lies;
            shadow.current.position.set(x, y + 0.035, z);
        }
        const tall = (JOINTS.neck + 0.22) * size;
        street.setHead(who, {
            x,
            y: lies ? y + 0.25 : y + air + tall - (sits ? 0.2 * size : 0),
            z: lies ? z - tall : z,
            seen: true,
        });
        rig.current.position.y =
            Math.abs(Math.cos(stride)) * 0.05 * pace - (sits ? 0.2 : 0);
        rig.current.rotation.x = run ? pace * 0.22 : 0;
        rig.current.scale.y = 1 + Math.sin(time * 2) * 0.01;
        const swing = Math.sin(stride) * pace * (run ? 1.05 : 0.6);
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(
                sits ? -1.45 : air ? 0.6 - i * 1.2 : i ? -swing : swing,
                0,
                0,
            ),
        );
        const posed = armsOf(now, time);
        arms.current.forEach((arm, i) => {
            const [a, b] = posed?.[i] ?? [
                (i ? swing : -swing) * 0.9,
                i ? 0.14 : -0.14,
            ];
            arm?.rotation.set(a, 0, b);
        });
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === pose;
        const { you } = street.run.walk;
        const looks =
            hears && !lies && now !== 'hands' && away(you, person) < NEAR;
        const turn = wrap(angle(person, you) - face);
        const talks = street.speaks(who);
        head.current.rotation.set(
            (now === 'hands' ? 0.45 : now === 'writes' ? 0.3 : -0.16) +
                (talks ? Math.sin(time * 9) * 0.06 : 0) +
                (pose === 'sleepy' || pose === 'tired'
                    ? 0.1 + Math.sin(time * 1.3) * 0.07
                    : 0),
            MathUtils.lerp(
                head.current.rotation.y,
                looks ? MathUtils.clamp(turn, -0.9, 0.9) : 0,
                0.15,
            ),
            0,
        );
    });
    const { cloth, toon } = street.materials;
    return (
        <>
            <group ref={root} scale={size}>
                <group ref={rig}>
                    <mesh geometry={parts.torso} material={cloth} />
                    <group ref={head} position-y={JOINTS.neck}>
                        <mesh geometry={parts.head} material={cloth} />
                        <mesh geometry={parts.hair} material={toon} />
                        {Object.entries(parts.faces).map(([name, face]) => (
                            <mesh
                                key={name}
                                ref={(mesh) => {
                                    faces.current[name as Pose] = mesh;
                                }}
                                geometry={face}
                                material={cloth}
                            />
                        ))}
                    </group>
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(group) => {
                                arms.current[i] = group;
                            }}
                            position={[side * 0.235, JOINTS.arm, 0]}
                        >
                            <mesh geometry={parts.arm} material={cloth} />
                            {side > 0 && (
                                <group position-y={-0.34}>{children}</group>
                            )}
                        </group>
                    ))}
                    {parts.legs.map((leg, i) => (
                        <mesh
                            key={leg.id}
                            ref={(mesh) => {
                                legs.current[i] = mesh;
                            }}
                            geometry={leg}
                            material={cloth}
                            position={[
                                (i ? 1 : -1) * JOINTS.hips,
                                JOINTS.hip,
                                0,
                            ]}
                        />
                    ))}
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}

/** One of the others who live here. `look` is a number: everybody with it looks the same. */
export function Villager({
    street,
    look,
    at,
    gesture,
}: {
    street: StreetState;
    look: number;
    at: () => Person | undefined;
    gesture?: () => Gesture | undefined;
}) {
    const [parts] = useState(() => buildBody(COMPANY[look % COMPANY.length]));
    const root = useRef<Group>(null);
    const head = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        const person = at();
        if (!root.current || !shadow.current || !head.current) return;
        root.current.visible = !!person;
        shadow.current.visible = !!person;
        if (!person) return;
        const { x, y, z, face, stride, pace, air } = person;
        root.current.position.set(x, y + air, z);
        root.current.rotation.y = face;
        shadow.current.position.set(x, y + 0.03, z);
        const now = gesture?.();
        const swing = Math.sin(stride) * pace * 0.6;
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(i ? -swing : swing, 0, 0),
        );
        const posed = armsOf(now, street.calm ? 0 : clock.elapsedTime + look);
        arms.current.forEach((arm, i) => {
            const [a, b] = posed?.[i] ?? [
                (i ? swing : -swing) * 0.9,
                i ? 0.14 : -0.14,
            ];
            arm?.rotation.set(a, 0, b);
        });
        head.current.rotation.x = now === 'hands' ? 0.45 : -0.1;
    });
    const { cloth } = street.materials;
    return (
        <>
            <group ref={root} scale={1.16}>
                <mesh geometry={parts.torso} material={cloth} />
                <group ref={head} position-y={SHOULDER}>
                    <mesh geometry={parts.head} material={cloth} />
                </group>
                {[-1, 1].map((side, i) => (
                    <mesh
                        key={`arm ${side}`}
                        ref={(mesh) => {
                            arms.current[i] = mesh;
                        }}
                        geometry={parts.arm}
                        material={cloth}
                        position={[side * 0.2, SHOULDER - 0.04, 0]}
                    />
                ))}
                {[-1, 1].map((side, i) => (
                    <mesh
                        key={`leg ${side}`}
                        ref={(mesh) => {
                            legs.current[i] = mesh;
                        }}
                        geometry={parts.leg}
                        material={cloth}
                        position={[side * 0.09, HIP, 0]}
                    />
                ))}
            </group>
            <Disc ref={shadow} />
        </>
    );
}

export type Sheep = Spot & {
    y?: number;
    face: number;
    stride: number;
    /** 0 standing, 1 walking. */
    pace: number;
    /** Eats: its head is down. */
    eats?: boolean;
};
export function SheepAt({
    street,
    at,
}: {
    street: StreetState;
    at: () => Sheep | undefined;
}) {
    const [parts] = useState(buildSheep);
    const root = useRef<Group>(null);
    const head = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        const sheep = at();
        if (!root.current || !head.current || !shadow.current) return;
        root.current.visible = !!sheep;
        shadow.current.visible = !!sheep;
        if (!sheep) return;
        const { x, y = 0, z, face, stride, pace, eats } = sheep;
        const time = street.calm ? 0 : clock.elapsedTime;
        root.current.position.set(
            x,
            y + Math.abs(Math.sin(stride)) * 0.05 * pace,
            z,
        );
        root.current.rotation.y = face;
        shadow.current.position.set(x, y + 0.03, z);
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(
                Math.sin(stride) * 0.6 * pace * (i ? -1 : 1),
                0,
                0,
            ),
        );
        head.current.position.y = eats
            ? 0.24
            : 0.48 + Math.sin(time * 1.6 + x) * 0.015;
        head.current.rotation.set(
            eats ? 0.5 + Math.sin(time * 7) * 0.08 : 0,
            Math.sin(time * 0.6 + x * 3) * 0.25,
            0,
        );
    });
    const { fur, cloth } = street.materials;
    return (
        <>
            <group ref={root}>
                <mesh geometry={parts.body} material={fur} />
                <group ref={head} position={[0, 0.48, 0.3]}>
                    <mesh geometry={parts.head} material={cloth} />
                </group>
                {parts.legs.map((leg, i) => (
                    <mesh
                        key={leg.id}
                        ref={(mesh) => {
                            legs.current[i] = mesh;
                        }}
                        geometry={leg}
                        material={cloth}
                        position-y={0.2}
                    />
                ))}
            </group>
            <Disc ref={shadow} />
        </>
    );
}
