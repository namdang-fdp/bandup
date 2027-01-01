import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { ease } from '@/features/town/engine/player';
import { BU, buildBu } from '../engine/models';
import type { StreetState } from '../engine/state';
import { VIEW } from '../engine/view';
import { angle, wrap } from '../logic/spot';

export function Bu({ street }: { street: StreetState }) {
    const { run, materials, calm, Held } = street;
    const { walk } = run;
    const [parts] = useState(buildBu);
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const limbs = useRef<(Group | null)[]>([]);
    const ears = useRef<(Mesh | null)[]>([]);
    const smile = useRef<Mesh>(null);
    const gasp = useRef<Mesh>(null);
    const torch = useRef<Mesh>(null);
    const sheet = useRef<Mesh>(null);
    const item = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const flop = useRef(0);
    const lift = useRef(0);
    const turn = useRef(0);

    useFrame(({ clock }, dt) => {
        if (!root.current || !rig.current || !head.current) return;
        const { x, y, z, air, face, stride, pace, speed, rise } = walk.you;
        const time = clock.elapsedTime;
        const mood = street.mood();
        const fast = speed > 3.2;
        const swing = Math.sin(stride) * pace * (fast ? 1.1 : 0.7);
        const idle = calm ? 0 : 1 - pace;

        root.current.position.set(x, y + air, z);
        // Shows what it holds to the camera, and itself.
        const { shows, digs } = run.pose ?? {};
        const aim = shows
            ? VIEW.yaw + clampTo(wrap(angle(walk.you, shows) - VIEW.yaw), 0.6)
            : face;
        turn.current += wrap(aim - turn.current) * ease(shows ? 12 : 40, dt);
        root.current.rotation.y = turn.current;
        // Hops more than it walks
        rig.current.position.y =
            Math.abs(Math.cos(stride)) * (fast ? 0.1 : 0.055) * pace;
        rig.current.rotation.x = pace * (fast ? 0.24 : 0.08);
        const squash = air > 0 ? 0.07 * Math.sign(rise) : 0;
        rig.current.scale.set(
            1 - squash / 2,
            1 + squash + Math.sin(time * 2.4) * 0.018 * idle,
            1 - squash / 2,
        );

        lift.current +=
            ((shows ? 1 : 0) - lift.current) * (calm ? 1 : ease(12, dt));
        const up = lift.current;
        const [left, right, legLeft, legRight] = limbs.current;
        const surprised = mood === 'surprised';
        left?.rotation.set(
            -swing * 0.9 - up * 2.75 - air * 3,
            0,
            -0.35 + up * 0.2 - air - (surprised ? 1.2 : 0),
        );
        right?.rotation.set(
            swing * 0.9 - up * 2.75 - air * 3,
            0,
            0.35 - up * 0.2 + air + (surprised ? 1.2 : 0),
        );
        if (walk.torch && !up) right?.rotation.set(-1.25, 0, 0.1);
        if (digs) {
            // Both paws in it
            const dig = calm ? 0 : Math.sin(time * 19) * 0.35;
            left?.rotation.set(-1.5 + dig, 0, 0.15);
            right?.rotation.set(-1.5 - dig, 0, -0.15);
        }
        // A paw to the chin
        if (mood === 'thinks') left?.rotation.set(-2.1, 0.5, 0.35);
        legLeft?.rotation.set(air ? 0.7 : swing, 0, 0);
        legRight?.rotation.set(air ? -0.5 : -swing, 0, 0);

        // Ears come after the body does.
        const want =
            pace * (fast ? -0.95 : -0.3) + (air > 0 ? rise * -0.16 : 0);
        flop.current += (want - flop.current) * ease(9, dt);
        ears.current.forEach((ear, i) => {
            const side = i ? 1 : -1;
            ear?.rotation.set(
                flop.current + Math.sin(stride * 2 + i) * 0.1 * pace,
                0,
                side * -(surprised ? 0.02 : 0.12) +
                    Math.sin(time * 1.7 + i * 2) * 0.04 * idle,
            );
        });
        head.current.rotation.set(
            up * -0.12,
            mood === 'thinks'
                ? 0
                : Math.sin(time * 0.7) * 0.18 * idle * (1 - up),
            mood === 'thinks' ? 0.16 : Math.sin(stride) * 0.05 * pace,
        );
        if (smile.current) smile.current.visible = !surprised;
        if (gasp.current) gasp.current.visible = surprised;
        if (torch.current) torch.current.visible = walk.torch && !shows;
        if (sheet.current) sheet.current.visible = walk.covered > 0;
        if (item.current) {
            item.current.visible = up > 0.05;
            item.current.scale.setScalar(Math.max(0.01, up * 1.7));
            item.current.rotation.y =
                VIEW.yaw -
                turn.current +
                (calm ? 0 : Math.sin(time * 1.6) * 0.25);
        }
        shadow.current?.position.set(x, y + 0.02, z);
        shadow.current?.scale.setScalar(1 - Math.min(0.5, air));
    });

    const white = materials.fur;
    return (
        <>
            <group ref={root} name="bu">
                <group ref={rig} scale={1}>
                    <mesh geometry={parts.body} material={white} />
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(limb) => {
                                limbs.current[i] = limb;
                            }}
                            position={[side * 0.18, BU.arm, 0]}
                        >
                            <mesh geometry={parts.arm} material={white} />
                            {side > 0 && (
                                <mesh
                                    ref={torch}
                                    geometry={parts.torch}
                                    material={white}
                                    position={[0, -0.22, 0.02]}
                                    rotation-x={1.25}
                                />
                            )}
                        </group>
                    ))}
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(limb) => {
                                limbs.current[i + 2] = limb;
                            }}
                            position={[side * 0.095, BU.hip, 0]}
                        >
                            <mesh geometry={parts.leg} material={white} />
                        </group>
                    ))}
                    <group ref={head} name="bu-head" position-y={BU.neck}>
                        <mesh geometry={parts.head} material={white} />
                        <mesh
                            ref={smile}
                            geometry={parts.smile}
                            material={white}
                        />
                        <mesh
                            ref={gasp}
                            geometry={parts.gasp}
                            material={white}
                        />
                        {parts.ears.map((ear, i) => (
                            <mesh
                                key={ear.id}
                                ref={(mesh) => {
                                    ears.current[i] = mesh;
                                }}
                                geometry={ear}
                                material={white}
                                position={[i ? 0.13 : -0.13, BU.ear - 0.04, 0]}
                            />
                        ))}
                        <mesh
                            ref={sheet}
                            geometry={parts.sheet}
                            material={white}
                        />
                    </group>
                    <group
                        ref={item}
                        position={[0, 1.72, 0.12]}
                        visible={false}
                    >
                        {Held && <Held street={street} />}
                    </group>
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}

const clampTo = (a: number, most: number) => Math.max(-most, Math.min(most, a));
