/** What moves in chapter 3: the bridge that is there or not, a fire, a wind, and people who are not really here. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    ConeGeometry,
    MeshBasicMaterial,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import { ease } from '@/features/town/engine/player';
import { createRandom } from '@/features/town/engine/random';
import { ball, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { BODIES } from '../place/bodies';
import { drawBridge, drawBroken } from '../place/camp';
import { Folk } from '../place/folk';
import { ASHES, BRIDGE, FALLEN_SIGN, HOOK, STREAM } from '../place/spots';
import * as things from '../place/things';
import { Water } from '../place/water';
import { POURS } from './game';
import type { CampRun } from './run';
import { LINKS } from './talk';

type Props = { street: StreetState<CampRun> };

/** Last night it was still there. Since you were there, it is there again. */
function Bridge({ street }: Props) {
    const whole = useRef<Mesh>(null);
    const broken = useRef<Group>(null);
    const [shapes] = useState(() => ({
        whole: make((b) => drawBridge({ inked: b })),
        broken: make((b) => drawBroken({ inked: b })),
        // The rope of Mrs. Bay, much too short
        rope: make((b) => {
            b.tube(
                [
                    [0.6, 0.95, 0.1],
                    [0.4, 0.5, -0.5],
                    [0.5, -1.2, -0.8],
                    [0.42, -2.3, -0.8],
                ],
                0.05,
                '#f0cd90',
            );
        }),
    }));
    useFrame(() => {
        const { night, game } = street.run;
        const there = !!night || game.doused >= POURS;
        if (whole.current) whole.current.visible = there;
        if (broken.current) broken.current.visible = !there;
    });
    const { toon } = street.materials;
    return (
        <group position={[64.5, 0, BRIDGE[3]]}>
            <mesh ref={whole} geometry={shapes.whole} material={toon} />
            <group ref={broken}>
                <mesh geometry={shapes.broken} material={toon} />
                <mesh geometry={shapes.rope} material={toon} />
            </group>
        </group>
    );
}

/** On its face in the grass, until somebody turns it over. */
function Sign({ street }: Props) {
    const board = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            b.box(1.5, 0.06, 0.9, '#e9bf8c', 0, 0, 0);
            b.box(0.12, 0.06, 1.1, '#8a5a3c', 0, -0.05, 0.75);
            b.box(1.1, 0.01, 0.14, '#d9534f', 0, 0.062, -0.18);
            b.box(0.9, 0.01, 0.1, '#351d2d', 0, 0.062, 0.1);
        }),
    );
    useFrame((_, dt) => {
        if (!board.current) return;
        const { looking, game } = street.run;
        const up = looking === 'sign' || game.found.includes('sign');
        const k = street.calm ? 99 : 6;
        board.current.rotation.z +=
            ((up ? 0 : Math.PI) - board.current.rotation.z) * ease(k, dt);
        board.current.rotation.x +=
            ((up ? 0.7 : 0) - board.current.rotation.x) * ease(k, dt);
        board.current.position.y = up ? 0.36 : 0.1;
    });
    return (
        <group
            ref={board}
            position={[FALLEN_SIGN.x, 0.1, FALLEN_SIGN.z]}
            rotation-z={Math.PI}
        >
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}

/** Smaller with every bucket. */
function Fire({ street }: Props) {
    const all = useRef<Group>(null);
    const flames = useRef<(Mesh | null)[]>([]);
    const sparks = useRef<(Mesh | null)[]>([]);
    const size = useRef(1);
    const [shapes] = useState(() => ({
        flames: [
            ['#f0602e', 0.42, 1.25],
            ['#f79a33', 0.3, 0.95],
            ['#fbd452', 0.19, 0.62],
        ].map(([color, r, h]) =>
            make((b) =>
                b.add(
                    new ConeGeometry(r as number, h as number, 9),
                    color as string,
                    { pos: [0, (h as number) / 2, 0] },
                ),
            ),
        ),
        spark: make((b) => b.add(ball(0.045, 6), '#ffb13d')),
    }));
    useFrame(({ clock }, dt) => {
        if (!all.current) return;
        const { night, game } = street.run;
        all.current.visible = !!night;
        if (!night) return;
        const to = 1 - game.doused / POURS;
        size.current += (to - size.current) * ease(3, dt);
        const time = street.calm ? 0 : clock.elapsedTime;
        flames.current.forEach((flame, i) =>
            flame?.scale.set(
                size.current * (1 + Math.sin(time * 9 + i) * 0.08),
                size.current * (1 + Math.sin(time * 13 + i * 2) * 0.16) + 0.001,
                size.current,
            ),
        );
        const blows = night.wind === 'blows';
        sparks.current.forEach((spark, i) => {
            if (!spark) return;
            const k = (time * (blows ? 0.9 : 0.5) + i * 0.17) % 1;
            spark.visible = size.current > 0.1;
            spark.position.set(
                Math.sin(i * 2.1) * 0.2 + k * (blows ? 3.4 : 0.4),
                0.7 + k * 1.5,
                Math.cos(i * 1.7) * 0.2 - k * (blows ? 2.6 : 0.1),
            );
        });
    });
    const { bright } = street.materials;
    return (
        <group ref={all} position={[ASHES.x, 0.08, ASHES.z]} visible={false}>
            {shapes.flames.map((shape, i) => (
                <mesh
                    key={shape.id}
                    ref={(flame) => {
                        flames.current[i] = flame;
                    }}
                    geometry={shape}
                    material={bright}
                    position={[0, 0, i * 0.16]}
                />
            ))}
            {Array.from({ length: 7 }, (_, i) => (
                <mesh
                    key={i}
                    ref={(spark) => {
                        sparks.current[i] = spark;
                    }}
                    geometry={shapes.spark}
                    material={bright}
                    layers={1}
                />
            ))}
        </group>
    );
}

/** Leaves that come before the wind does, and then a lot of them. */
function Wind({ street }: Props) {
    const all = useRef<(Mesh | null)[]>([]);
    const [shape] = useState(() =>
        make((b) =>
            b.add(ball(0.12, 8), '#9fd0b4', { scale: [1.5, 0.25, 0.7] }),
        ),
    );
    const [leaves] = useState(() => {
        const random = createRandom(4);
        return Array.from({ length: 26 }, () => ({
            z: random(-5, 5),
            y: random(0.3, 2.6),
            start: random(0, 20),
            quick: random(0.8, 1.3),
        }));
    });
    useFrame(({ clock }) => {
        const { night, you } = street.run;
        const wind = night?.wind ?? 'calm';
        const many = wind === 'blows' ? leaves.length : wind === 'warn' ? 9 : 0;
        const time = clock.elapsedTime * (wind === 'blows' ? 15 : 6);
        all.current.forEach((leaf, i) => {
            if (!leaf) return;
            const { z, y, start, quick } = leaves[i];
            leaf.visible = i < many;
            leaf.position.set(
                you.x - 10 + ((time * quick + start) % 20),
                y + Math.sin(time * 0.8 + start) * 0.2,
                you.z + z,
            );
            leaf.rotation.set(time * 0.7, start, time * 0.5);
        });
    });
    return leaves.map(({ start }, i) => (
        <mesh
            key={start}
            ref={(leaf) => {
                all.current[i] = leaf;
            }}
            geometry={shape}
            material={street.materials.bright}
            layers={1}
            visible={false}
        />
    ));
}

/** The lantern on its post, and the bucket in front of Bu. */
function Tools({ street }: Props) {
    const lantern = useRef<Mesh>(null);
    const bucket = useRef<Group>(null);
    const water = useRef<Mesh>(null);
    const [shapes] = useState(() => ({
        lantern: things.buildLantern(),
        bucket: make((b) => {
            b.cyl(0.19, 0.14, 0.24, '#8fa3c4', 0, 0, 0, { sides: 14 });
            b.add(new TorusGeometry(0.19, 0.015, 5, 16, Math.PI), '#3a2430', {
                pos: [0, 0.24, 0],
            });
        }),
        water: make((b) => {
            b.cyl(0.17, 0.17, 0.02, '#8fd0e8', 0, 0.22, 0, { sides: 14 });
        }),
    }));
    useFrame(() => {
        const { night, you } = street.run;
        if (lantern.current) lantern.current.visible = !!night?.hung;
        if (!bucket.current || !water.current) return;
        bucket.current.visible = !!night?.hung;
        water.current.visible = !!night?.full;
        bucket.current.position.set(
            you.x + Math.sin(you.face) * 0.36,
            0.2 + you.air,
            you.z + Math.cos(you.face) * 0.36,
        );
        bucket.current.rotation.y = you.face;
    });
    const { cloth } = street.materials;
    return (
        <>
            <mesh
                ref={lantern}
                geometry={shapes.lantern}
                material={cloth}
                position={[HOOK.x - 0.3, 1, HOOK.z + 0.1]}
                scale={1.4}
            />
            <group ref={bucket}>
                <mesh geometry={shapes.bucket} material={cloth} />
                <mesh ref={water} geometry={shapes.water} material={cloth} />
            </group>
        </>
    );
}

/** Four links of one evening, over the ashes. */
function Chain({ street }: Props) {
    const all = useRef<Group>(null);
    const rings = useRef<(Group | null)[]>([]);
    const [shape] = useState(() =>
        make((b) => b.add(new TorusGeometry(0.3, 0.075, 8, 22), '#ffe08a')),
    );
    const [grey] = useState(() =>
        make((b) => b.add(new TorusGeometry(0.3, 0.075, 8, 22), '#9a92b0')),
    );
    useFrame(({ clock }) => {
        if (!all.current) return;
        const { game, night, choosing, hand, other } = street.run;
        all.current.visible =
            !night &&
            game.sorry.length === 3 &&
            !game.open &&
            (choosing || !!hand.asking || !!other || game.nuts > 0);
        const time = street.calm ? 0 : clock.elapsedTime;
        rings.current.forEach((ring, i) => {
            if (!ring) return;
            ring.position.y = 1.5 + Math.sin(time * 1.5 + i) * 0.08;
            const [bright, dull] = ring.children;
            dull.visible = game.tried.includes(LINKS[i]);
            bright.visible = !dull.visible;
        });
    });
    const { bright, toon } = street.materials;
    return (
        <group ref={all} position={[ASHES.x - 0.75, 0, ASHES.z]}>
            {LINKS.map((id, i) => (
                <group
                    key={id}
                    ref={(ring) => {
                        rings.current[i] = ring;
                    }}
                    position-x={i * 0.5}
                    rotation={[i % 2 ? Math.PI / 2.4 : 0, 0, 0]}
                >
                    <mesh geometry={shape} material={bright} />
                    <mesh geometry={grey} material={toon} />
                </group>
            ))}
        </group>
    );
}

/** Something red and bushy, and it is in a hurry. */
function Tail({ street }: Props) {
    const tail = useRef<Group>(null);
    const since = useRef(0);
    const [shape] = useState(() => BODIES.pip().tail!.shape);
    useFrame((_, dt) => {
        if (!tail.current) return;
        const on = street.run.last === 2;
        since.current = on ? since.current + dt : 0;
        const k = since.current / 1.3;
        tail.current.visible = on && k < 1;
        tail.current.position.set(
            62.4 + k * 5.4,
            0.2 + Math.abs(Math.sin(k * 9)) * 0.5,
            -43.5,
        );
    });
    return (
        <group ref={tail} rotation={[0.5, Math.PI / 2, 0]} visible={false}>
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const plain = street as never;
    const [ghost] = useState(
        () =>
            new MeshBasicMaterial({
                vertexColors: true,
                color: '#a9c8ff',
                transparent: true,
                opacity: 0.55,
            }),
    );
    useEffect(() => street.onDispose(() => ghost.dispose()), [street, ghost]);
    useFrame(() => {
        // Out of the radio on Bu's back
        if (!run.lamIsHere && !run.night)
            street.setHead('lam', {
                ...run.you,
                y: run.you.y + 0.95,
                seen: false,
            });
    });
    const over = () => run.last !== undefined || run.game.end;
    return (
        <>
            <Folk
                street={plain}
                who="duy"
                at={() =>
                    run.night || run.other === 'lit' ? undefined : run.duy
                }
                mood={() =>
                    over()
                        ? run.last
                            ? 'sad'
                            : 'happy'
                        : run.game.sorry.includes('duy')
                          ? 'tired'
                          : 'sad'
                }
            />
            <Folk
                street={plain}
                who="pip"
                at={() => (run.night || over() ? undefined : run.pip)}
                mood={() =>
                    run.game.found.length < 4
                        ? 'panic'
                        : run.game.sorry.includes('pip')
                          ? 'smirk'
                          : 'sad'
                }
            />
            <Folk
                street={plain}
                who="lam"
                at={() => (run.lamIsHere ? run.lam : undefined)}
                mood={() =>
                    over()
                        ? 'happy'
                        : run.game.sorry.includes('lam')
                          ? 'calm'
                          : 'worried'
                }
            />
            <Folk
                street={plain}
                who="duy"
                material={ghost}
                tells
                at={() => (run.night ? run.ghost : undefined)}
                mood={() => 'happy'}
                looks={false}
            />
            <Folk
                street={plain}
                who="lam"
                material={ghost}
                at={() => (run.other === 'call' ? run.runner : undefined)}
                mood={() => 'worried'}
                looks={false}
            />
            <Bridge street={street} />
            <Sign street={street} />
            <Fire street={street} />
            <Wind street={street} />
            <Tools street={street} />
            <Chain street={street} />
            <Tail street={street} />
            <Water street={plain} area={STREAM} level={() => -0.34} />
        </>
    );
}
