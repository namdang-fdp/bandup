import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MathUtils, type Group, type Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { ease } from '@/features/town/engine/player';
import type { Person } from '../../../street/engine/person';
import type { StreetState } from '../../../street/engine/state';
import { angle, away, wrap } from '../../../street/logic/spot';
import { buildFolk, MOODS, type Folk, type Moods } from './folk';

/** Their heads turn to Bu this near, in metres. */
const NEAR = 5;

/**
 * Somebody of the market, where your rules say. Tells the speech bubbles where the head is, so draw
 * each of them once. `size` is a number to multiply with: here people are as big as the wand says.
 */
export function Someone<W extends Folk>({
    street,
    who,
    at,
    mood,
    size = () => 1,
    shade = true,
}: {
    street: StreetState;
    who: W;
    /** Read in every frame. Nothing: they are not there. */
    at: () => Person | undefined;
    mood: () => Moods[W];
    size?: () => number;
    /** A shadow under the feet. */
    shade?: boolean;
}) {
    const [parts] = useState(() => buildFolk(who));
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Group | null)[]>([]);
    const faces = useRef<Record<string, Mesh | null>>({});
    const { cloth, toon } = street.materials;
    useFrame(({ clock }, dt) => {
        if (!root.current || !rig.current || !head.current) return;
        const person = at();
        root.current.visible = !!person;
        if (shadow.current) shadow.current.visible = !!person && shade;
        if (!person) {
            const last = street.heads.get(who);
            if (last) street.setHead(who, { ...last, seen: false });
            return;
        }
        const { x, y, z, air, face, stride, pace, run } = person;
        const now = mood();
        const times = size();
        const { calm } = street;
        const time = calm ? 0 : clock.elapsedTime;
        root.current.position.set(x, y + 0.01 + air, z);
        root.current.rotation.y = face;
        root.current.scale.setScalar(times);
        shadow.current?.position.set(x, y + 0.03, z);
        shadow.current?.scale.setScalar(times);
        street.setHead(who, {
            x,
            y: y + air + (parts.neck + 0.2) * times,
            z,
            seen: true,
        });
        const talks = street.speaks(who);
        rig.current.position.y =
            Math.abs(Math.cos(stride)) * 0.05 * pace +
            (talks ? Math.abs(Math.sin(time * 7)) * 0.02 : 0);
        rig.current.rotation.x = run ? pace * 0.2 : 0;
        rig.current.scale.y = 1 + Math.sin(time * 2) * 0.01;

        const swing = Math.sin(stride) * pace * (run ? 1.05 : 0.6);
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(air ? 0.6 - i * 1.2 : i ? -swing : swing, 0, 0),
        );
        const { arms: pose } = MOODS[now];
        const shaky = now === 'panic' ? Math.sin(time * 16) * 0.14 : 0;
        arms.current.forEach((arm, i) => {
            if (!arm) return;
            const side = i ? 1 : -1;
            const [lift, out] = pose?.[i] ?? [0, 0.14];
            const k = calm ? 1 : ease(9, dt);
            const wave = talks ? Math.sin(time * 8 + i * 2) * 0.16 : 0;
            const up = -(lift + (lift ? wave : Math.abs(wave))) + shaky * side;
            arm.rotation.x +=
                (up +
                    (lift ? 0 : (i ? swing : -swing) * 0.9) -
                    arm.rotation.x) *
                k;
            arm.rotation.z += (side * out - arm.rotation.z) * k;
        });
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === now;

        const { you } = street.run.walk;
        const turn = wrap(angle(person, you) - face);
        const looks = away(you, person) < NEAR * Math.max(1, times);
        head.current.rotation.set(
            // Up a little: the camera is above them.
            (now === 'wary' || now === 'shy' ? 0.02 : -0.2) +
                (talks ? Math.sin(time * 9) * 0.05 : 0),
            MathUtils.lerp(
                head.current.rotation.y,
                now === 'wary'
                    ? -0.7
                    : looks
                      ? MathUtils.clamp(turn, -0.8, 0.8)
                      : 0,
                0.12,
            ),
            0,
        );
    });
    return (
        <>
            <group ref={root}>
                <group ref={rig}>
                    <mesh geometry={parts.torso} material={cloth} />
                    <group ref={head} position-y={parts.neck}>
                        <mesh geometry={parts.head} material={cloth} />
                        <mesh geometry={parts.hair} material={toon} />
                        {Object.entries(parts.faces).map(([name, face]) => (
                            <mesh
                                key={name}
                                ref={(mesh) => {
                                    faces.current[name] = mesh;
                                }}
                                geometry={face}
                                material={cloth}
                            />
                        ))}
                    </group>
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(arm) => {
                                arms.current[i] = arm;
                            }}
                            position={[side * parts.wide, parts.shoulder, 0]}
                        >
                            <mesh geometry={parts.arm} material={cloth} />
                        </group>
                    ))}
                    {[-1, 1].map((side, i) => (
                        <mesh
                            key={side}
                            ref={(mesh) => {
                                legs.current[i] = mesh;
                            }}
                            geometry={parts.leg}
                            material={cloth}
                            position={[side * parts.hips, parts.hip, 0]}
                        />
                    ))}
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}
