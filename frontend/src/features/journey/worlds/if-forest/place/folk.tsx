/** Everybody of the forest who walks around. The head tells the speech bubbles where it is. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MathUtils, type Group, type Material, type Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import type { Person } from '../../../street/engine/person';
import type { StreetState } from '../../../street/engine/state';
import { angle, away, wrap } from '../../../street/logic/spot';
import { BODIES, type FolkId, type Moods } from './bodies';

const NEAR = 4.5;
const SIZE: Partial<Record<FolkId, number>> = { pip: 0.86, colonel: 1.12 };

export function Folk<W extends FolkId>({
    street,
    who,
    at,
    mood,
    material,
    tells = !material,
    holds = true,
    looks = true,
}: {
    street: StreetState;
    who: W;
    /** Read in every frame. Nothing: not there. */
    at: () => Person | undefined;
    mood: () => Moods[W];
    /** A ghost of them, from last night. It tells no bubble where it is. */
    material?: Material;
    /** A ghost that speaks: its bubble has to know where it is. */
    tells?: boolean;
    /** What they have in their hand. */
    holds?: boolean | (() => boolean);
    /** Turns the head to Bu. */
    looks?: boolean;
}) {
    const [body] = useState(BODIES[who]);
    const size = SIZE[who] ?? 1;
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const tail = useRef<Group>(null);
    const held = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Mesh | null)[]>([]);
    const faces = useRef<Record<string, Mesh | null>>({});
    useFrame(({ clock }) => {
        if (!root.current || !rig.current || !head.current) return;
        const person = at();
        root.current.visible = !!person;
        if (shadow.current) shadow.current.visible = !!person && !material;
        if (!person) {
            const last = street.heads.get(who);
            if (last?.seen && tells)
                street.setHead(who, { ...last, seen: false });
            return;
        }
        const { x, y, z, air, face, stride, pace, run } = person;
        const now = mood();
        const time = street.calm ? 0 : clock.elapsedTime;
        root.current.position.set(x, y + 0.01 + air, z);
        root.current.rotation.y = face;
        shadow.current?.position.set(x, y + 0.03, z);
        if (tells)
            street.setHead(who, {
                x: x + Math.sin(face) * (body.lean ?? 0) * size,
                y: y + air + (body.neck + body.eyes) * size,
                z: z + Math.cos(face) * (body.lean ?? 0) * size,
                seen: true,
            });
        const hops = who === 'pip';
        rig.current.position.y =
            Math.abs(Math.cos(stride)) * (hops ? 0.12 : 0.05) * pace;
        rig.current.rotation.x = run ? pace * 0.22 : 0;
        // A goose walks from side to side.
        rig.current.rotation.z =
            who === 'colonel' ? Math.sin(stride) * 0.12 * pace : 0;
        rig.current.scale.y = 1 + Math.sin(time * 2.1) * 0.012;
        const swing = Math.sin(stride) * pace * (run ? 1.05 : 0.6);
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(air ? 0.6 - i * 1.2 : i ? -swing : swing, 0, 0),
        );
        const talks = tells && street.speaks(who);
        arms.current.forEach((arm, i) => {
            const side = i ? 1 : -1;
            const wave = talks && i === 0 && who !== 'colonel';
            arm?.rotation.set(
                (i ? swing : -swing) * 0.9 -
                    (i && body.held ? 0.9 : 0) -
                    (wave ? 0.9 + Math.sin(time * 7) * 0.2 : 0),
                0,
                side * 0.16,
            );
        });
        if (held.current)
            held.current.visible = typeof holds === 'boolean' ? holds : holds();
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === now;
        if (tail.current) {
            // Under it when there is danger
            const hides = now === 'panic' ? 1.15 : 0;
            tail.current.rotation.x +=
                (hides +
                    Math.sin(time * 2.3) * 0.07 -
                    tail.current.rotation.x) *
                0.2;
            tail.current.rotation.z = Math.sin(time * 1.7) * 0.1;
        }
        const { you } = street.run.walk;
        const turns = looks && away(you, person) < NEAR;
        const turn = wrap(angle(person, you) - face);
        head.current.rotation.set(
            // Up a little: the camera is above them.
            (now === 'sad' || now === 'shy' ? 0.06 : -0.18) +
                (talks ? Math.sin(time * 9) * 0.05 : 0),
            MathUtils.lerp(
                head.current.rotation.y,
                turns ? MathUtils.clamp(turn, -0.9, 0.9) : 0,
                0.15,
            ),
            0,
        );
    });
    const cloth = material ?? street.materials.cloth;
    return (
        <>
            <group ref={root}>
                <group ref={rig} scale={1}>
                    <group scale={size}>
                        <mesh geometry={body.torso} material={cloth} />
                        <group
                            ref={head}
                            position={[0, body.neck, body.lean ?? 0]}
                        >
                            <mesh geometry={body.head} material={cloth} />
                            {body.hair && (
                                <mesh
                                    geometry={body.hair}
                                    material={material ?? street.materials.toon}
                                />
                            )}
                            {Object.entries(body.faces).map(([name, face]) => (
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
                        {body.limb &&
                            [-1, 1].map((side, i) => (
                                <mesh
                                    key={side}
                                    ref={(mesh) => {
                                        arms.current[i] = mesh;
                                    }}
                                    geometry={body.limb}
                                    material={cloth}
                                    position={[
                                        side * body.shoulders,
                                        body.arm,
                                        0,
                                    ]}
                                />
                            ))}
                        {body.held && (
                            <group
                                ref={held}
                                position={[
                                    body.shoulders + 0.03,
                                    body.arm - 0.22,
                                    0.26,
                                ]}
                            >
                                <mesh geometry={body.held} material={cloth} />
                            </group>
                        )}
                        {[-1, 1].map((side, i) => (
                            <mesh
                                key={side}
                                ref={(mesh) => {
                                    legs.current[i] = mesh;
                                }}
                                geometry={body.leg}
                                material={cloth}
                                position={[side * body.hips, body.hip, 0]}
                                scale-x={side}
                            />
                        ))}
                        {body.tail && (
                            <group
                                ref={tail}
                                position={[0, body.tail.y, body.tail.z]}
                            >
                                <mesh
                                    geometry={body.tail.shape}
                                    material={cloth}
                                />
                            </group>
                        )}
                    </group>
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}
