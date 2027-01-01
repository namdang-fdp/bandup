import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MathUtils, type Group, type Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { HIP, SHOULDER } from '@/features/town/engine/body';
import type { Person } from '../../../street/engine/person';
import type { StreetState } from '../../../street/engine/state';
import { angle, away, wrap } from '../../../street/logic/spot';
import { buildFolk, TALL, type Somebody } from './folk';

/** What their arms do. */
export type Gesture = 'calm' | 'points' | 'cheers' | 'worries' | 'holds';
const ARMS: Record<
    Gesture,
    readonly [left: number, right: number, out: number]
> = {
    calm: [0, 0, 0.16],
    points: [0, -1.45, 0.12],
    cheers: [-2.7, -2.7, 0.35],
    worries: [-2.2, -2.2, -0.35],
    holds: [-1.1, -1.1, -0.1],
};
const NEAR = 5;

/** Mrs. Cuc, Ms. Thoa or Vinh, where your rules say. The speech bubbles find them by themselves. */
export function Folk({
    street,
    who,
    at,
    does,
}: {
    street: StreetState;
    who: Somebody;
    /** Read in every frame. Nothing: they are not there. */
    at: () => Person | undefined;
    does?: () => Gesture;
}) {
    const [parts] = useState(() => buildFolk(who));
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const arms = useRef<(Mesh | null)[]>([]);
    const tall = TALL[who];
    useFrame(({ clock }) => {
        if (!root.current || !rig.current || !head.current) return;
        const person = at();
        root.current.visible = !!person;
        if (shadow.current) shadow.current.visible = !!person;
        if (!person) {
            const last = street.heads.get(who);
            if (last) street.setHead(who, { ...last, seen: false });
            return;
        }
        const { x, y, z, air, face, stride, pace, run } = person;
        const time = street.calm ? 0 : clock.elapsedTime;
        root.current.position.set(x, y + air, z);
        root.current.rotation.y = face;
        shadow.current?.position.set(x, y + 0.02, z);
        street.setHead(who, {
            x,
            y: y + air + (SHOULDER + 0.22) * tall,
            z,
            seen: true,
        });
        rig.current.position.y = Math.abs(Math.cos(stride)) * 0.05 * pace;
        rig.current.rotation.x = run ? pace * 0.2 : 0;
        const swing = Math.sin(stride) * pace * (run ? 1 : 0.6);
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(i ? -swing : swing, 0, 0),
        );
        const [left, right, out] =
            ARMS[pace > 0.3 ? 'calm' : (does?.() ?? 'calm')];
        const moves = Math.sin(time * (out > 0.3 ? 9 : 2.4)) * 0.08;
        arms.current.forEach((arm, i) =>
            arm?.rotation.set(
                (i ? right : left) + (i ? swing : -swing) * 0.9 + moves,
                0,
                (i ? 1 : -1) * out,
            ),
        );
        const { you } = street.run.walk;
        const turn = wrap(angle(person, you) - face);
        head.current.rotation.set(
            -0.12 + (street.speaks(who) ? Math.sin(time * 9) * 0.06 : 0),
            MathUtils.lerp(
                head.current.rotation.y,
                away(you, person) < NEAR
                    ? MathUtils.clamp(turn, -0.9, 0.9)
                    : Math.sin(time * 0.5) * 0.25,
                0.12,
            ),
            0,
        );
    });
    const { cloth } = street.materials;
    return (
        <>
            <group ref={root} scale={tall}>
                <group ref={rig}>
                    <mesh geometry={parts.torso} material={cloth} />
                    <mesh geometry={parts.dress.torso} material={cloth} />
                    <group ref={head} position-y={SHOULDER}>
                        <mesh geometry={parts.head} material={cloth} />
                        <mesh geometry={parts.dress.head} material={cloth} />
                    </group>
                    {[-1, 1].map((side, i) => (
                        <group key={side}>
                            <mesh
                                ref={(arm) => {
                                    arms.current[i] = arm;
                                }}
                                geometry={parts.arm}
                                material={cloth}
                                position={[side * 0.2, SHOULDER - 0.04, 0]}
                            />
                            <mesh
                                ref={(leg) => {
                                    legs.current[i] = leg;
                                }}
                                geometry={parts.leg}
                                material={cloth}
                                position={[side * 0.09, HIP, 0]}
                            />
                        </group>
                    ))}
                </group>
            </group>
            <Disc ref={shadow} scale={1.3} />
        </>
    );
}
