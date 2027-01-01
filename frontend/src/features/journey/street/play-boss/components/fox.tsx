/** Cáo Bẫy: a top hat, a long coat, and the tail that you have seen before. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { BufferGeometry, Group, Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { ease } from '@/features/town/engine/player';
import type { StreetState } from '../../engine/state';
import { GUESTS, UP } from '../data/map';
import { buildBox, buildFox, FOX } from '../engine/models';
import type { FoxPose } from '../engine/duel';
import type { BossRun } from '../engine/run';

type Props = { street: StreetState<BossRun> };
/** Taller than anybody in the street, and not only because of the hat. */
const SIZE = 1.22;
type Arm = readonly [x: number, z: number];
/** Both arms in each pose: forward, and away from the body. The left one first. */
const ARMS: Record<FoxPose | 'carries' | 'sits', readonly [Arm, Arm]> = {
    smirk: [
        [0.1, -0.75],
        [-1.75, 0.35],
    ],
    sits: [
        [0.25, -0.3],
        [-1.75, 0.35],
    ],
    laugh: [
        [-0.5, -1.5],
        [-0.5, 1.5],
    ],
    lose: [
        [-2.3, -0.5],
        [-2.3, 0.5],
    ],
    bow: [
        [-0.9, 0.5],
        [0.2, 1.4],
    ],
    pant: [
        [0.1, -0.3],
        [0.1, 0.3],
    ],
    carries: [
        [-1.25, 0.16],
        [-1.25, -0.16],
    ],
};

/** Where he is right now, and what he does there. */
function now(run: BossRun, speaks: boolean) {
    const { game, fox, duel, chase, finale } = run;
    const { stage } = game;
    if (stage === 'duel') {
        const sits = fox.y > UP + 1;
        return {
            at: fox,
            pose: duel.pose,
            sits,
            cards: duel.phase === 'lost' ? 3 : 4 - game.round,
        };
    }
    if (stage === 'chase' || stage === 'tell') {
        if (chase.hides) return;
        // He needs both paws for the box.
        return { at: fox, pose: chase.pose, carries: !chase.shocked, cards: 0 };
    }
    if (stage !== 'party' && stage !== 'done') return;
    if (finale.now === 'why')
        return { at: fox, pose: 'pant' as const, cards: 0 };
    const pose: FoxPose = finale.cheer > 0 ? 'laugh' : speaks ? 'bow' : 'smirk';
    return { at: { ...fox, ...GUESTS.fox, y: UP, pace: 0 }, pose, cards: 1 };
}

export function Fox({ street }: Props) {
    const [parts] = useState(buildFox);
    const [parcel] = useState(buildBox);
    // He shines a little more than the others: this is his theatre.
    const [cloth] = useState(() => {
        const own = street.materials.cloth.clone();
        own.emissive.set('#ff9a70');
        own.emissiveIntensity = 0.2;
        street.onDispose(() => own.dispose());
        return own;
    });
    useEffect(
        () =>
            street.onDispose(() => {
                for (const part of Object.values({ ...parts, ...parcel }))
                    for (const each of 'dispose' in part
                        ? [part as BufferGeometry]
                        : (Object.values(part) as BufferGeometry[]))
                        each.dispose();
            }),
        [street, parts, parcel],
    );
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const arms = useRef<(Group | null)[]>([]);
    const legs = useRef<(Group | null)[]>([]);
    const tail = useRef<(Group | null)[]>([]);
    const faces = useRef<Partial<Record<FoxPose, Mesh | null>>>({});
    const cards = useRef<(Mesh | null)[]>([]);
    const box = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    useFrame(({ clock }, dt) => {
        if (!root.current || !rig.current || !head.current) return;
        const is = now(street.run, street.speaks('fox'));
        root.current.visible = !!is;
        if (shadow.current) shadow.current.visible = !!is && !is.sits;
        if (!is) {
            const last = street.heads.get('fox');
            if (last) street.setHead('fox', { ...last, seen: false });
            return;
        }
        const { at, pose } = is;
        const time = street.calm ? 0 : clock.elapsedTime;
        const laughs = pose === 'laugh';
        const hop = laughs ? Math.abs(Math.sin(time * 9)) * 0.05 : 0;
        // The seat of his trousers is on the beam.
        const y = at.y - (is.sits ? (FOX.hip - 0.08) * SIZE : 0);
        root.current.position.set(at.x, y + hop, at.z);
        root.current.rotation.y = at.face;
        shadow.current?.position.set(at.x, at.y + 0.03, at.z);
        street.setHead('fox', {
            x: at.x,
            y: y + (FOX.neck + 0.3) * SIZE,
            z: at.z,
            seen: true,
        });
        const k = street.calm ? 1 : ease(11, dt);
        const bow =
            pose === 'bow' ? 0.75 : pose === 'pant' && !at.pace ? 0.34 : 0;
        rig.current.rotation.x +=
            (bow + at.pace * 0.2 - rig.current.rotation.x) * k;
        rig.current.position.y = Math.abs(Math.cos(at.stride)) * 0.07 * at.pace;
        const swing = Math.sin(at.stride) * at.pace;
        const does = is.carries
            ? 'carries'
            : is.sits && pose === 'smirk'
              ? 'sits'
              : pose;
        arms.current.forEach((arm, i) => {
            if (!arm) return;
            const [x, z] = ARMS[does][i];
            const wave =
                does === 'lose' || laughs
                    ? Math.sin(time * 11 + i * 2) * 0.14
                    : 0;
            arm.rotation.x += (x + wave - arm.rotation.x) * k;
            arm.rotation.z += (z - arm.rotation.z) * k;
        });
        legs.current.forEach((leg, i) =>
            leg?.rotation.set(
                is.sits
                    ? -1.15 + Math.sin(time * 2.2 + i * 2.4) * 0.22
                    : (i ? -swing : swing) * 1.05,
                0,
                0,
            ),
        );
        const talks = street.speaks('fox');
        head.current.rotation.set(
            (talks ? Math.sin(time * 9) * 0.07 : 0) +
                (laughs ? -0.28 : 0) +
                (is.sits ? 0.22 : -0.08),
            0,
            pose === 'smirk' ? Math.sin(time * 1.1) * 0.08 : 0,
        );
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === pose;
        cards.current.forEach((card, i) => {
            if (card) card.visible = i < is.cards;
        });
        if (box.current) box.current.visible = !!is.carries;
        // Down from the beam, or out behind him
        tail.current.forEach((joint, i) =>
            joint?.rotation.set(
                is.sits ? (i ? -0.22 : -0.75) : i ? 0.16 : 0.25 + 0.3 * at.pace,
                Math.sin(time * (at.pace ? 7 : 2.6) - i * 0.8) * 0.28,
                0,
            ),
        );
    });
    const hang = (i: number): ReactNode =>
        parts.tail[i] && (
            <group
                ref={(joint) => {
                    tail.current[i] = joint;
                }}
                position={i ? [0, 0, -0.27] : [0, FOX.tail, -0.24]}
            >
                <mesh geometry={parts.tail[i]} material={cloth} />
                {hang(i + 1)}
            </group>
        );
    return (
        <>
            <group ref={root} visible={false} scale={SIZE}>
                <group ref={rig}>
                    <mesh geometry={parts.torso} material={cloth} />
                    {hang(0)}
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(arm) => {
                                arms.current[i] = arm;
                            }}
                            position={[side * 0.22, FOX.arm - 0.04, 0]}
                        >
                            <mesh geometry={parts.arm} material={cloth} />
                            {side > 0 &&
                                [0, 1, 2].map((n) => (
                                    <mesh
                                        key={n}
                                        ref={(card) => {
                                            cards.current[n] = card;
                                        }}
                                        geometry={parts.card}
                                        material={cloth}
                                        position={[
                                            (n - 1) * 0.1,
                                            -0.45,
                                            0.14 + n * 0.014,
                                        ]}
                                        rotation={[1.5, 0, (1 - n) * 0.32]}
                                    />
                                ))}
                        </group>
                    ))}
                    <group ref={head} position-y={FOX.neck}>
                        <mesh geometry={parts.head} material={cloth} />
                        {Object.entries(parts.faces).map(([name, face]) => (
                            <mesh
                                key={name}
                                ref={(mesh) => {
                                    faces.current[name as FoxPose] = mesh;
                                }}
                                geometry={face}
                                material={cloth}
                            />
                        ))}
                    </group>
                    <group ref={box} position={[0, 0.5, 0.5]} visible={false}>
                        <mesh geometry={parcel.box} material={cloth} />
                        {[0, 1].map((side) => (
                            <mesh
                                key={side}
                                geometry={parcel.flap}
                                material={cloth}
                                position={[side ? 0.28 : -0.28, 0.45, 0]}
                                rotation-y={side ? Math.PI : 0}
                            />
                        ))}
                    </group>
                </group>
                {[-1, 1].map((side, i) => (
                    <group
                        key={side}
                        ref={(leg) => {
                            legs.current[i] = leg;
                        }}
                        position={[side * 0.11, FOX.hip, 0]}
                    >
                        <mesh geometry={parts.leg} material={cloth} />
                    </group>
                ))}
            </group>
            <Disc ref={shadow} />
        </>
    );
}
