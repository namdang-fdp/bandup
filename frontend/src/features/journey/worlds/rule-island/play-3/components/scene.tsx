import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { SphereGeometry, type Group } from 'three';
import { person } from '../../../../street/engine/person';
import type { StreetState } from '../../../../street/engine/state';
import { Islander, SheepAt, Villager, type Gesture } from '../../place/people';
import { TOWER } from '../../place/spots';
import { drawBell, Leaf, useMade, Waves } from '../../place/things';
import { BELL, BLOCKS, CROWD, FLAG, GATE, SLOTS, WALL } from '../data/map';
import { height } from '../logic/blocks';
import { beltIn, ropesIn } from '../logic/track';
import type { RaceRun } from '../engine/run';

type Props = { street: StreetState<RaceRun> };

/** Three ropes with bells, where they hang in this round. */
function Ropes({ street }: Props) {
    const all = useRef<Group>(null);
    const [x0, x1, z0, z1] = SLOTS[0];
    const middle = (x0 + x1) / 2;
    const shape = useMade(street, (b) => {
        for (const rope of ropesIn([x0, x1, z0, z1])) {
            const x = rope.x - middle;
            for (const z of [rope.z0 + 0.06, rope.z1])
                b.cyl(0.07, 0.08, 1.25, '#8a5a3c', x, 0, z, { sides: 8 });
            for (const y of [0.45, 0.95]) {
                b.box(
                    0.05,
                    0.05,
                    rope.z1 - rope.z0,
                    '#d3202e',
                    x,
                    y,
                    (rope.z0 + rope.z1) / 2,
                );
                for (let z = rope.z0 + 0.35; z < rope.z1 - 0.1; z += 0.5)
                    b.add(new SphereGeometry(0.07, 8, 6), '#fbd452', {
                        pos: [x, y - 0.08, z],
                    });
            }
        }
    });
    useFrame(() => {
        const place = street.run.places.find(({ id }) => id === 'ropes')!;
        if (all.current)
            all.current.position.x = (place.area[0] + place.area[1]) / 2;
    });
    return (
        <group ref={all}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}
/** Half of the track rolls back to the east. */
function Belt({ street }: Props) {
    const all = useRef<Group>(null);
    const bars = useRef<Group>(null);
    const [x0, x1, z0, z1] = beltIn(SLOTS[0]);
    const [w, d] = [x1 - x0, z1 - z0];
    const floor = useMade(street, (b) => {
        b.box(w, 0.06, d, '#6b5a70', 0, 0, 0);
        for (const side of [-1, 1])
            b.box(w, 0.14, 0.1, '#fbd452', 0, 0, (side * d) / 2);
    });
    const arrow = useMade(street, (b) => {
        for (const side of [-1, 1])
            b.box(0.55, 0.02, 0.12, '#fff4e6', 0, 0.07, side * 0.2, {
                rot: [0, side * 0.75, 0],
            });
    });
    useFrame(({ clock }) => {
        const place = street.run.places.find(({ id }) => id === 'belt')!;
        if (!all.current || !bars.current) return;
        all.current.position.x = (place.area[0] + place.area[1]) / 2;
        bars.current.children.forEach((bar, i) => {
            const k =
                (clock.elapsedTime * (street.calm ? 0.1 : 0.5) + i / 4) % 1;
            bar.position.x = (k - 0.5) * (w - 0.7);
        });
    });
    return (
        <group ref={all} position-z={(z0 + z1) / 2}>
            <mesh geometry={floor} material={street.materials.toon} />
            <group ref={bars}>
                {[0, 1, 2, 3].map((i) => (
                    <group key={i}>
                        <mesh
                            geometry={arrow}
                            material={street.materials.toon}
                        />
                    </group>
                ))}
            </group>
        </group>
    );
}
/** Coloured holds on both sides. It is low while Bu wades behind it, or you would not see Bu. */
function Wall({ street }: Props) {
    const all = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        b.box(4.6, 2.2, 0.6, '#c98f62', 0, 0, 0);
        b.box(4.7, 0.12, 0.7, '#8a5a3c', 0, 2.2, 0);
        for (let i = 0; i < 22; i++)
            b.add(
                new SphereGeometry(0.09, 8, 6),
                ['#d9534f', '#fbd452', '#4f7fc4', '#5f9e6e'][i % 4],
                {
                    pos: [
                        -2 + ((i * 0.83) % 4),
                        0.3 + ((i * 0.47) % 1.7),
                        i % 2 ? 0.32 : -0.32,
                    ],
                },
            );
    });
    useFrame((_, dt) => {
        if (!all.current) return;
        const { you, game } = street.run;
        const low = game.stage === 'first' && you.x > 32 && you.z > 7.6;
        const wanted = low ? 0.12 : 1;
        all.current.scale.y +=
            (wanted - all.current.scale.y) *
            (street.calm ? 1 : Math.min(1, dt * 8));
    });
    return (
        <group ref={all} position={[(WALL[0] + WALL[1]) / 2, 0, 13]}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}
function Blocks({ street }: Props) {
    const all = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        b.cyl(0.42, 0.46, 0.5, '#f0b93f', 0, -0.5, 0, { sides: 12 });
        b.cyl(0.43, 0.43, 0.05, '#fff4e6', 0, -0.03, 0, { sides: 12 });
    });
    useFrame(() => {
        all.current?.children.forEach((block, i) => {
            block.position.y = 0.1 + height(street.run.relay.clock, i) * 0.34;
        });
    });
    return (
        <group ref={all}>
            {BLOCKS.map(({ x, z }) => (
                <group key={x} position={[x, 0.2, z]}>
                    <mesh geometry={shape} material={street.materials.toon} />
                </group>
            ))}
        </group>
    );
}
function Bell({ street }: Props) {
    const bell = useRef<Group>(null);
    const shape = useMade(street, (b) => drawBell(b));
    useFrame(() => {
        const { rang } = street.run;
        if (bell.current)
            bell.current.rotation.z =
                rang < 1.6 && !street.calm ? Math.sin(rang * 16) * 0.5 : 0;
    });
    return (
        <>
            <group
                ref={bell}
                position={[BELL.x + 0.12, 1.45, BELL.z - 0.3]}
                scale={0.72}
            >
                <mesh geometry={shape} material={street.materials.toon} />
            </group>
            <Waves
                street={street}
                color="#fbd452"
                at={() =>
                    street.run.rang < 1.6 ? { ...BELL, y: 1.1 } : undefined
                }
            />
        </>
    );
}
/** Shut until the bell was rung. */
function Gate({ street }: Props) {
    const bar = useRef<Group>(null);
    const w = GATE[1] - GATE[0];
    const posts = useMade(street, (b) => {
        for (const x of [0, w])
            b.cyl(0.1, 0.12, 1.5, '#8a5a3c', x, 0, 0, { sides: 8 });
    });
    const shape = useMade(street, (b) => {
        for (let i = 0; i < 8; i++)
            b.box(
                w / 8,
                0.16,
                0.12,
                i % 2 ? '#fff4e6' : '#e0312f',
                (i + 0.5) * (w / 8),
                0,
                0,
            );
    });
    useFrame((_, dt) => {
        if (!bar.current) return;
        const wanted = street.run.rung ? 1.35 : 0;
        bar.current.rotation.z +=
            (wanted - bar.current.rotation.z) *
            (street.calm ? 1 : Math.min(1, dt * 5));
    });
    return (
        <group position={[GATE[0], 0, 12]}>
            <mesh geometry={posts} material={street.materials.toon} />
            <group ref={bar} position-y={0.85}>
                <mesh geometry={shape} material={street.materials.toon} />
            </group>
        </group>
    );
}
function Flag({ street }: Props) {
    const cloth = useRef<Group>(null);
    const pole = useMade(street, (b) => {
        b.cyl(0.05, 0.06, 2.9, '#fff4e6', 0, 0, 0, { sides: 8 });
        b.add(new SphereGeometry(0.1, 10, 7), '#fbd452', { pos: [0, 2.95, 0] });
        b.cyl(0.5, 0.56, 0.16, '#e9d3c4', 0, 0, 0, { sides: 14 });
    });
    const shape = useMade(street, (b) => {
        for (let i = 0; i < 4; i++)
            b.box(
                0.3,
                0.75,
                0.05,
                i % 2 ? '#fbd452' : '#e0312f',
                0.18 + i * 0.3,
                0,
                Math.sin(i * 1.4) * 0.07,
            );
    });
    useFrame(({ clock }) => {
        if (cloth.current)
            cloth.current.rotation.y = street.calm
                ? 0.2
                : 0.2 + Math.sin(clock.elapsedTime * 2.2) * 0.25;
    });
    return (
        <group position={[FLAG.x, 0, FLAG.z]}>
            <mesh geometry={pole} material={street.materials.toon} />
            <group ref={cloth} position-y={2}>
                <mesh geometry={shape} material={street.materials.toon} />
            </group>
        </group>
    );
}
/** The prize hangs over Mr. Kien's shoulder, until it is yours. */
function Key({ street }: Props) {
    const all = useRef<Group>(null);
    const shape = useMade(street, (b) => {
        b.cyl(0.16, 0.16, 0.05, '#f0b93f', 0, 0.12, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 16,
        });
        b.box(0.07, 0.42, 0.05, '#f0b93f', 0, -0.36, 0);
        for (const y of [-0.34, -0.2])
            b.box(0.13, 0.06, 0.05, '#f0b93f', 0.09, y, 0);
    });
    useFrame(({ clock }) => {
        if (!all.current) return;
        const { kien, you, game, hook } = street.run;
        const yours = hook;
        const who = yours ? you : kien;
        all.current.visible =
            game.stage === 'team' ||
            game.stage === 'won' ||
            (hook && !street.run.opened);
        all.current.position.set(
            who.x + (yours ? 0 : 0.5),
            yours ? 1.25 : 1.5,
            who.z + 0.1,
        );
        all.current.rotation.y = street.calm
            ? 0
            : Math.sin(clock.elapsedTime * 1.8) * 0.6;
    });
    return (
        <group ref={all} scale={1.1}>
            <mesh geometry={shape} material={street.materials.bright} />
        </group>
    );
}
/** The frame of the tower door, without the lock: the leaf turns now. */
function Frame({ street }: Props) {
    const shape = useMade(street, (b) => {
        for (const side of [-1, 1])
            b.box(0.26, 2.3, 0.34, '#d9b7a0', side * 0.8, 0, 0);
        b.box(1.86, 0.3, 0.34, '#d9b7a0', 0, 2.1, 0);
        b.box(1.4, 2.1, 0.05, '#2b2040', 0, 0, -0.1);
    });
    return (
        <mesh
            geometry={shape}
            material={street.materials.toon}
            position={[TOWER.x, 0, TOWER.z - 0.25]}
        />
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const { desk } = run;
    const [crowd] = useState(() => CROWD.map((spot) => person(spot)));
    const kienDoes = (): Gesture | undefined =>
        run.game.stage === 'team' && !street.speaks('kien')
            ? 'hands'
            : run.game.stage === 'won'
              ? 'holds'
              : undefined;
    return (
        <>
            <Ropes street={street} />
            <Belt street={street} />
            <Wall street={street} />
            <Blocks street={street} />
            <Bell street={street} />
            <Gate street={street} />
            <Flag street={street} />
            <Key street={street} />
            <Frame street={street} />
            <Leaf
                street={street}
                at={{ x: TOWER.x, z: TOWER.z - 0.1 }}
                w={1.3}
                h={2}
                color="#3f8f95"
                open={() => run.opened}
                way={-1}
            />
            <Islander
                street={street}
                who="kien"
                at={() => run.kien}
                mood={() => desk.mood('kien') ?? 'happy'}
                gesture={kienDoes}
            />
            <Islander
                street={street}
                who="hanh"
                at={() => run.hanh}
                mood={() => desk.mood('hanh') ?? 'proud'}
                gesture={() =>
                    run.races && desk.talking ? 'cheers' : undefined
                }
            />
            <Islander
                street={street}
                who="bao"
                at={() => run.bao}
                mood={() => desk.mood('bao') ?? 'happy'}
                gesture={() =>
                    run.relay.phase === 'climbs' && run.game.stage === 'bao'
                        ? 'cheers'
                        : undefined
                }
            />
            {crowd.map((one, i) => (
                <Villager
                    key={CROWD[i].x}
                    street={street}
                    look={i}
                    at={() => one}
                    gesture={() =>
                        run.game.stage === 'team' ||
                        (i + Math.floor(run.walk.clock / 3)) % 3
                            ? 'hands'
                            : 'cheers'
                    }
                />
            ))}
            {run.sheep.map((_, i) => (
                <SheepAt key={i} street={street} at={() => run.sheep[i]} />
            ))}
            <Waves
                street={street}
                size={2.2}
                color="#ff8f5a"
                at={() =>
                    run.hook && run.opened
                        ? { x: TOWER.x, y: 1.3, z: TOWER.z + 0.4 }
                        : undefined
                }
            />
        </>
    );
}
