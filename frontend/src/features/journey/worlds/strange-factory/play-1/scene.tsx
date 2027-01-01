import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { C } from '@/features/town/kit/draw';
import { drawCrates } from '../../../street/components/obstacles';
import { make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Bolt } from '../kit/bolt';
import { Arm, Belt } from '../kit/machines';
import { Folk } from '../kit/people';
import { bottle, buildGoods, buildSheet, type Goods } from '../kit/things';
import { BELT as FRAME, IRON, TEAL } from '../place/parts';
import { items } from './data';
import { ARMS, BELT, DOOR_Z, DOORS, PILE, postOf } from './map';
import type { GoodsRun } from './run';

type Props = { street: StreetState<GoodsRun> };

/** Three doors, and the box that is not a visitor. */
function Doors({ street }: Props) {
    const [parts] = useState(() => ({
        blue: make((b) => {
            b.box(DOORS.blue.w, 2.2, 0.12, '#3f74d0', 0, 0, 0);
            for (let y = 0.3; y < 2.1; y += 0.34)
                b.box(DOORS.blue.w, 0.04, 0.14, '#2c529c', 0, y, 0);
            b.box(0.5, 0.12, 0.08, C.sun, 0, 0.2, 0.08);
        }),
        big: make((b) => {
            for (const side of [-1, 1]) {
                b.box(1.46, 2.9, 0.14, '#8a4a52', side * 0.75, 0, 0);
                for (let x = 0.15; x < 1.4; x += 0.3)
                    b.box(0.05, 2.6, 0.16, IRON, side * x, 0.15, 0);
                b.box(0.1, 0.4, 0.12, C.sun, side * 0.16, 1.1, 0.12);
            }
        }),
        small: make((b) => {
            b.box(1, 2.1, 0.1, '#5f9e6e', 0.5, 0, 0);
            b.box(0.6, 0.6, 0.12, C.glassLit, 0.5, 1.25, 0);
            b.cyl(0.05, 0.05, 0.08, C.sun, 0.86, 0.95, 0.08, {
                rot: [Math.PI / 2, 0, 0],
            });
        }),
        crate: make((b) => {
            drawCrates([-0.65, 0.65, -0.6, 0.6, 1.1], b);
            b.box(1.34, 0.1, 1.24, '#8a5a3c', 0, 0.5, 0);
        }),
    }));
    const blue = useRef<Group>(null);
    const small = useRef<Group>(null);
    const crate = useRef<Group>(null);
    const open = useRef(0);
    useFrame((_, dt) => {
        const { boxAt, game } = street.run;
        if (!blue.current || !small.current || !crate.current) return;
        blue.current.scale.y =
            boxAt === undefined && street.run.you.z > 2.85 ? 1 : 0.12;
        crate.current.visible = boxAt !== undefined;
        crate.current.position.z = boxAt ?? 0;
        open.current +=
            (Number(game.step !== 'gate') - open.current) * Math.min(1, dt * 4);
        small.current.rotation.y = open.current * 1.9;
        // The wall goes down too when you are inside.
        const low = street.run.you.z < 2.85 ? 0.12 : 1;
        small.current.scale.y = low;
    });
    const { cloth } = street.materials;
    return (
        <>
            <group ref={blue} position={[DOORS.blue.x, 0, DOOR_Z]}>
                <mesh geometry={parts.blue} material={cloth} />
            </group>
            <BigDoor street={street} geometry={parts.big} />
            <group
                ref={small}
                position={[DOORS.small.x - DOORS.small.w / 2, 0, DOOR_Z]}
            >
                <mesh geometry={parts.small} material={cloth} />
            </group>
            <group ref={crate} position={[DOORS.blue.x, 0, 0]} visible={false}>
                <mesh geometry={parts.crate} material={cloth} />
            </group>
        </>
    );
}
function BigDoor({ street, geometry }: Props & { geometry: Mesh['geometry'] }) {
    const mesh = useRef<Mesh>(null);
    useFrame(() => {
        if (mesh.current)
            mesh.current.scale.y = street.run.you.z < 2.85 ? 0.12 : 1;
    });
    return (
        <mesh
            ref={mesh}
            geometry={geometry}
            material={street.materials.cloth}
            position={[DOORS.big.x, 0, DOOR_Z]}
        />
    );
}

/** One thing rides by, others lie on the floor where you put them. */
function Wares({ street }: Props) {
    const [goods] = useState(buildGoods);
    const all = useRef<Partial<Record<Goods, Group | null>>>({});
    useFrame(({ clock }) => {
        const { on, flying, game, jammed } = street.run;
        const shakes =
            jammed && !street.calm
                ? Math.sin(clock.elapsedTime * 40) * 0.02
                : 0;
        for (const { id } of items) {
            const own = all.current[id];
            if (!own) continue;
            const lies = game.pulled.includes(id);
            own.visible = on?.id === id || lies;
            if (!own.visible) continue;
            own.rotation.z = id === 'chair' ? -0.2 : 0;
            if (on?.id === id) {
                own.position.set(on.x + shakes, FRAME.y + 0.05, BELT.z);
                own.rotation.y = 0.2;
                continue;
            }
            const to = PILE[id]!;
            const k = flying?.id === id ? Math.min(1, flying.time / 0.7) : 1;
            const from = flying?.from ?? to.x;
            own.position.set(
                from + (to.x - from) * k,
                (FRAME.y + 0.05) * (1 - k) + Math.sin(k * Math.PI) * 0.9,
                BELT.z + (to.z - BELT.z) * k,
            );
            own.rotation.y = 0.2 + k * Math.PI * 2;
        }
    });
    return items.map(({ id }) => (
        <group
            key={id}
            ref={(own) => {
                all.current[id] = own;
            }}
            scale={id === 'sandals' ? 1.75 : 1.35}
            visible={false}
        >
            <mesh geometry={goods[id]} material={street.materials.cloth} />
        </group>
    ));
}

/** The bottle that runs out at the bottom, and things nobody ordered. */
function Yard({ street }: Props) {
    const [parts] = useState(() => {
        const goods = buildGoods();
        return {
            umbrella: goods.umbrella,
            chair: goods.chair,
            pot: goods.potOnLid,
            fan: goods.fan,
            bottle: make((b) => bottle(b)),
            drops: make((b) => {
                for (const [x, y, z] of [
                    [-0.05, 0.3, 0.02],
                    [0.06, 0.16, -0.03],
                    [0, 0.02, 0.05],
                    [-0.07, -0.14, -0.02],
                ])
                    b.cyl(0.02, 0.035, 0.12, '#8fd0ee', x, y, z, { sides: 8 });
            }),
            pool: make((b) => {
                b.cyl(0.55, 0.55, 0.01, '#8fd0ee', 0, 0, 0, { sides: 22 });
            }),
        };
    });
    const drops = useRef<Mesh>(null);
    const pool = useRef<Mesh>(null);
    useFrame(({ clock }, dt) => {
        if (!drops.current || !pool.current) return;
        const { pours, cuc } = street.run;
        drops.current.visible = pours;
        pool.current.visible = pours;
        drops.current.position.y =
            0.55 - (street.calm ? 0 : (clock.elapsedTime * 1.6) % 0.14);
        const k = Math.min(1, pool.current.scale.x + (pours ? dt * 0.5 : 0));
        pool.current.scale.set(k, 1, k);
        pool.current.position.set(cuc.x + 0.45, 0.012, cuc.z + 0.35);
    });
    const { cloth } = street.materials;
    const { cuc } = street.run;
    return (
        <>
            <mesh
                geometry={parts.umbrella}
                material={cloth}
                position={[0.1, 0.14, -4.3]}
                rotation={[0.9, 0.4, 0]}
            />
            <mesh
                geometry={parts.chair}
                material={cloth}
                position={[1.1, 0.14, -4.9]}
                rotation={[0, -0.5, -0.24]}
            />
            <mesh
                geometry={parts.pot}
                material={cloth}
                position={[2.1, 0.14, -4]}
            />
            <mesh
                geometry={parts.fan}
                material={cloth}
                position={[0.5, 0.4, -3.9]}
                rotation={[1.4, 0, 0.3]}
            />
            <group position={[cuc.x + 0.42, 0.72, cuc.z + 0.34]}>
                <mesh geometry={parts.bottle} material={cloth} scale={0.8} />
            </group>
            <mesh
                ref={drops}
                geometry={parts.drops}
                material={cloth}
                position={[cuc.x + 0.45, 0.5, cuc.z + 0.35]}
            />
            <mesh
                ref={pool}
                geometry={parts.pool}
                material={cloth}
                scale={0.1}
            />
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    return (
        <>
            <Doors street={street} />
            <Yard street={street} />
            <Belt
                street={street}
                x0={BELT.x0}
                x1={BELT.x1}
                z={BELT.z}
                went={() => run.went}
            />
            <Wares street={street} />
            {ARMS.map(({ x, z }, i) => (
                <Arm
                    key={x}
                    street={street}
                    x={x}
                    z={z}
                    seed={i}
                    works={() => run.works(i)}
                />
            ))}
            <Folk
                street={street}
                who="cuc"
                at={() => run.cuc}
                does={() => (run.game.step === 'gate' ? 'worries' : 'holds')}
            />
            <Folk
                street={street}
                who="thoa"
                at={() => run.thoa}
                does={() => {
                    const verdict = run.desk.verdict;
                    if (verdict) return verdict.right ? 'cheers' : 'worries';
                    return run.desk.ask ? 'points' : 'calm';
                }}
            />
            <Bolt
                street={street}
                at={() => run.guard}
                mood={() => 'wary'}
                light={() => ({ far: run.guard ? 5 : 0, half: 0.4 })}
            />
            <Sheet street={street} />
        </>
    );
}

/** In the last arm, until you take it. */
function Sheet({ street }: Props) {
    const [sheet] = useState(() => buildSheet(0.4, 0.5));
    const mesh = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (!mesh.current) return;
        const { game, reading } = street.run;
        mesh.current.visible = game.step === 'sheet' && !reading;
        mesh.current.position.y =
            1.35 + (street.calm ? 0 : Math.sin(clock.elapsedTime * 3) * 0.07);
    });
    const { x, z } = postOf(3);
    return (
        <mesh
            ref={mesh}
            geometry={sheet}
            material={street.materials.bright}
            position={[x, 1.35, z - 0.2]}
            visible={false}
        />
    );
}
/** What Bu holds up. */
export function Held({ street }: Props) {
    const [radio] = useState(() =>
        make((b) => {
            b.box(0.16, 0.26, 0.09, TEAL, 0, -0.1, 0);
            b.cyl(0.012, 0.012, 0.2, IRON, 0.05, 0.16, 0);
            b.box(0.1, 0.07, 0.02, C.sun, 0, 0.04, 0.05);
        }),
    );
    return <mesh geometry={radio} material={street.materials.cloth} />;
}
