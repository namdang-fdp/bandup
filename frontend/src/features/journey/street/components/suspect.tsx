import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MathUtils, type Group, type Material, type Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import {
    buildHoa,
    buildNam,
    buildTu,
    HOA,
    NAM,
    TU,
    type Body,
    type Moods,
} from '../engine/cast';
import type { Person } from '../engine/person';
import type { StreetState } from '../engine/state';
import { angle, away, wrap } from '../logic/spot';

const CAST: Record<
    keyof Moods,
    { build: () => Body; joints: typeof NAM; hips: number }
> = {
    nam: { build: buildNam, joints: NAM, hips: 0.11 },
    hoa: { build: buildHoa, joints: HOA, hips: 0.13 },
    tu: { build: buildTu, joints: TU, hips: 0.14 },
};
/** Their heads turn to Bu this near, in metres. */
const NEAR = 4;

/**
 * Nam, Ms. Hoa or Mr. Tu, where your rules say. The head tells the speech bubbles where it is, so
 * draw each of them once; give a `material` for a shadow of them, and that one tells nothing.
 */
export function Suspect<W extends keyof Moods>({
    street,
    who,
    at,
    mood,
    material,
}: {
    street: StreetState;
    who: W;
    /** Read in every frame. Nothing: they are not there. Moved by `walkTo`, `stand`, `lookAt`. */
    at: () => Person | undefined;
    mood: () => Moods[W];
    material?: Material;
}) {
    const { build, joints, hips } = CAST[who];
    const [parts] = useState(build);
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Mesh | null)[]>([]);
    const faces = useRef<Record<string, Mesh | null>>({});
    const poses = useRef<Record<string, Mesh | null>>({});
    useFrame(({ clock }) => {
        if (!root.current || !rig.current || !head.current) return;
        const person = at();
        const { calm } = street;
        root.current.visible = !!person;
        if (shadow.current) shadow.current.visible = !!person && !material;
        if (!person) {
            const last = street.heads.get(who);
            if (last && !material)
                street.setHead(who, { ...last, seen: false });
            return;
        }
        const { x, y, z, air, face, stride, pace, run } = person;
        const now = mood();
        const time = calm ? 0 : clock.elapsedTime;
        root.current.position.set(x, y + 0.01 + air, z);
        root.current.rotation.y = face;
        shadow.current?.position.set(x, y + 0.035, z);
        if (!material)
            street.setHead(who, {
                x,
                y: y + air + joints.neck + 0.22,
                z,
                seen: true,
            });
        rig.current.position.y = Math.abs(Math.cos(stride)) * 0.05 * pace;
        rig.current.rotation.x = run ? pace * 0.22 : 0;
        rig.current.scale.y = 1 + Math.sin(time * 2) * 0.01;

        const swing = Math.sin(stride) * pace * (run ? 1.05 : 0.6);
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(air ? 0.6 - i * 1.2 : i ? -swing : swing, 0, 0),
        );
        arms.current.forEach((arm, i) =>
            arm?.rotation.set((i ? swing : -swing) * 0.9, 0, i ? 0.14 : -0.14),
        );
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === now;
        for (const [name, mesh] of Object.entries(poses.current))
            if (mesh) mesh.visible = name === now;

        const { you } = street.run.walk;
        const looks = now !== 'sleepy' && away(you, person) < NEAR;
        const turn = wrap(angle(person, you) - face);
        const talks = !material && street.speaks(who);
        head.current.rotation.set(
            // Up a little: the camera is above them.
            -0.2 +
                (talks ? Math.sin(time * 9) * 0.05 : 0) +
                (now === 'sleepy' ? 0.1 + Math.sin(time * 1.3) * 0.08 : 0),
            MathUtils.lerp(
                head.current.rotation.y,
                looks ? MathUtils.clamp(turn, -0.9, 0.9) : 0,
                0.15,
            ),
            0,
        );
    });
    const cloth = material ?? street.materials.cloth;
    return (
        <>
            <group ref={root}>
                <group ref={rig}>
                    <mesh geometry={parts.torso} material={cloth} />
                    <group ref={head} position-y={joints.neck}>
                        <mesh geometry={parts.head} material={cloth} />
                        {parts.hair && (
                            <mesh
                                geometry={parts.hair}
                                material={material ?? street.materials.toon}
                            />
                        )}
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
                    {parts.arms
                        ? Object.entries(parts.arms).map(([name, pose]) => (
                              <mesh
                                  key={name}
                                  ref={(mesh) => {
                                      poses.current[name] = mesh;
                                  }}
                                  geometry={pose}
                                  material={cloth}
                              />
                          ))
                        : [-1, 1].map((side, i) => (
                              <mesh
                                  key={side}
                                  ref={(mesh) => {
                                      arms.current[i] = mesh;
                                  }}
                                  geometry={parts.arm}
                                  material={cloth}
                                  position={[side * 0.23, joints.arm, 0]}
                              />
                          ))}
                    {[-1, 1].map((side, i) => (
                        <mesh
                            key={side}
                            ref={(mesh) => {
                                legs.current[i] = mesh;
                            }}
                            geometry={parts.leg}
                            material={cloth}
                            position={[side * hips, joints.hip, 0]}
                            scale-x={side}
                        />
                    ))}
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}
