import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import type { StreetState } from '../../../street/engine/state';
import { BigCat, Hen } from '../place/animals';
import { Sparks, Thing } from '../place/magic';
import { Someone } from '../place/someone';
import { buildBiscuit, buildCake } from '../play-1/models';
import { AT, LEVELS, LOOSE, WARES, type Ware } from './map';
import * as models from './models';
import type { TowerRun } from './run';

type Props = { street: StreetState<TowerRun> };
const [, SECOND, THIRD] = LEVELS;

/** Comes out of the wall while you pull, and jumps into your paws at the end. */
function Ware({
    street,
    id,
    geometry,
}: Props & { id: Ware; geometry: Mesh['geometry'] }) {
    const { run, calm, materials } = street;
    const own = useRef<Mesh>(null);
    /** Seconds since it came out. */
    const out = useRef(run.gone(id) ? 9 : 0);
    const { x, y, z } = WARES[id];
    useFrame(({ clock }, dt) => {
        if (!own.current) return;
        const { pull, shakes, falling } = run;
        const gone = run.gone(id);
        out.current = gone ? out.current + dt : 0;
        own.current.visible = out.current < 0.9 && !run.bag && !run.hen;
        const time = calm ? 0 : clock.elapsedTime;
        const mine = pull?.id === id ? pull : undefined;
        const near = !gone && run.walk.near?.id === id;
        const part = mine?.part ?? 0;
        const up = Math.min(1, out.current / 0.7);
        own.current.position.set(
            x + (mine ? Math.sin(time * 40) * mine.strain * 0.02 : 0),
            y +
                up * 1.3 +
                (falling === undefined ? 0 : -Math.min(1, falling) * 0.3),
            z + part * 0.55 + up * 0.5,
        );
        own.current.rotation.z = Math.sin(time * 22) * shakes * 0.05;
        own.current.scale.setScalar(
            (near ? 1.06 + Math.sin(time * 5) * 0.02 : 1) * (1 - up * 0.95),
        );
    });
    return <mesh ref={own} geometry={geometry} material={materials.cloth} />;
}

/** What stands about on the edges. It leans with the tower, and is the first to fall. */
function Loose({ street }: Props) {
    const { run, materials, calm } = street;
    const [stacks] = useState(() => [0, 1, 2].map(models.buildLoose));
    const group = useRef<Group>(null);
    const lean = useRef(0);
    useFrame(({ clock }, dt) => {
        if (!group.current) return;
        const { tilt, shakes, falling } = run;
        lean.current += (tilt - lean.current) * Math.min(1, dt * 5);
        const time = calm ? 0 : clock.elapsedTime;
        const fall = Math.min(1, falling ?? 0);
        group.current.children.forEach((child, i) => {
            const side = i % 2 ? 1 : -1;
            child.rotation.z =
                side *
                (lean.current * 0.12 +
                    Math.sin(time * 14 + i) * shakes * 0.09 +
                    Math.sin(time * 1.3 + i) * 0.012 * (1 + lean.current) +
                    fall ** 2 * 1.6);
            child.position.y = LOOSE[i].y - fall ** 2 * 1.5;
            child.visible = fall < 1;
        });
    });
    return (
        <group ref={group}>
            {LOOSE.map(({ x, y, z }, i) => (
                <mesh
                    key={`${x},${z}`}
                    geometry={stacks[i % 3]}
                    material={materials.cloth}
                    position={[x, y, z]}
                />
            ))}
        </group>
    );
}

const PILLOWS = [
    [31.6, 3.2, '#f2a3c0'],
    [33.5, 3.5, '#8fd3c8'],
    [35.4, 3.1, '#fbd452'],
    [31.3, 4.9, '#c9b0ea'],
    [36, 4.9, '#f7b07a'],
] as const;
const FEATHERS = 26;
/** The giant pillows at the foot of the tower. Feathers fly when something lands on them. */
function Pillows({ street }: Props) {
    const { run, materials, calm } = street;
    const [all] = useState(() =>
        PILLOWS.map(([, , color]) => models.buildPillow(color)),
    );
    const [feather] = useState(models.buildFeather);
    const group = useRef<Group>(null);
    const feathers = useRef<Group>(null);
    useFrame(() => {
        if (!group.current || !feathers.current) return;
        const { falling } = run;
        const there = falling !== undefined;
        group.current.visible = there;
        feathers.current.visible = there && falling > 1.1;
        if (!there) return;
        const land = Math.max(0, falling - 1.2);
        group.current.scale.y = calm
            ? 1
            : 1 - Math.exp(-land * 6) * Math.sin(land * 16) * 0.35;
        feathers.current.children.forEach((child, i) => {
            const a = i * 2.4;
            const r = 0.6 + ((i * 7) % 9) * 0.3;
            const t = Math.min(land, 4);
            child.position.set(
                AT.pillows.x + Math.sin(a) * r * (1 - Math.exp(-t * 2)) * 1.4,
                0.5 + Math.sin(Math.min(1, t) * 1.57) * 2.4 - t * 0.5,
                AT.pillows.z + Math.cos(a) * r,
            );
            child.rotation.set(t * 2 + i, 0, Math.sin(t * 3 + i));
        });
    });
    return (
        <>
            <group ref={group} visible={false}>
                {PILLOWS.map(([x, z], i) => (
                    <mesh
                        key={x}
                        geometry={all[i]}
                        material={materials.cloth}
                        position={[x, 0, z]}
                        rotation-y={i * 0.7}
                    />
                ))}
            </group>
            <group ref={feathers} visible={false}>
                {Array.from({ length: FEATHERS }, (_, i) => (
                    <mesh
                        key={i}
                        geometry={feather}
                        material={materials.cloth}
                    />
                ))}
            </group>
        </>
    );
}

function Cat({ street }: Props) {
    const { run, materials } = street;
    const [fish] = useState(models.buildFish);
    const { cat } = AT;
    return (
        <>
            <BigCat
                street={street}
                size={() => 3}
                awake={() => !run.catSleeps()}
                at={() => {
                    const { jumped } = run;
                    if (run.hen !== undefined) return;
                    if (run.catSleeps())
                        return { ...cat, y: SECOND.y, face: -0.15 };
                    if (jumped === undefined || jumped > 2.4) return;
                    // After the fish, and down
                    const k = Math.max(0, jumped - 0.7) / 1.4;
                    return {
                        x: cat.x - k * 7,
                        y:
                            SECOND.y * Math.max(0, 1 - k * k) +
                            Math.sin(Math.min(1, k) * Math.PI) * 1.3,
                        z: cat.z + k * 8,
                        face: Math.PI + 0.9,
                    };
                }}
            />
            <Thing
                street={street}
                at={() => {
                    const { jumped } = run;
                    if (jumped === undefined || jumped > 2) return;
                    const k = jumped / 1.1;
                    return {
                        x: cat.x + 2 - k * 8,
                        y: 1.2 + Math.sin(Math.min(1, k) * Math.PI) * 3.4,
                        z: 1.6 - Math.sin(Math.min(1, k) * Math.PI) * 4 + k * 2,
                    };
                }}
                turn={() => (run.jumped ?? 0) * 5}
                size={() => 1.6}
            >
                <mesh geometry={fish} material={materials.cloth} />
            </Thing>
        </>
    );
}

export function Scene({ street }: Props) {
    const { run, materials } = street;
    const { people } = run;
    const [wares] = useState(models.buildWares);
    const [bag] = useState(() => wares.find(([id]) => id === 'bag')![1]);
    const [ladder] = useState(() => models.buildLadder(2));
    const [ropes] = useState(models.buildRopes);
    const [rope] = useState(models.buildRope);
    const [hanging] = useState(() => models.buildHanging(1.9));
    const [cake] = useState(buildCake);
    const [biscuit] = useState(buildBiscuit);
    const { cloth } = materials;
    const { you } = run.walk;
    return (
        <>
            <Someone
                street={street}
                who="phuc"
                at={() => people.at('phuc')}
                mood={() => people.moods.phuc}
            />
            <Someone
                street={street}
                who="nga"
                at={() => people.at('nga')}
                mood={() => people.moods.nga}
            />
            <Someone
                street={street}
                who="na"
                at={() => people.at('na')}
                mood={() => people.moods.na}
                size={() => run.naSize}
                shade={false}
            />
            {wares.map(([id, geometry]) => (
                <Ware key={id} street={street} id={id} geometry={geometry} />
            ))}
            <Loose street={street} />
            <Pillows street={street} />
            <Cat street={street} />
            <mesh
                geometry={ladder}
                material={cloth}
                position={[AT.ladder.x, 0, AT.ladder.z + 0.16]}
                rotation-x={-0.16}
            />
            <mesh geometry={ropes} material={cloth} position={[27, 0, 1.18]} />
            <Thing
                street={street}
                at={() =>
                    run.otherLadder ? { x: 27.55, y: 0, z: 2.9 } : undefined
                }
                turn={() => 0.5}
            >
                <mesh geometry={ladder} material={cloth} />
            </Thing>
            {/* Over your shoulder, until it hangs */}
            <Thing
                street={street}
                at={() =>
                    run.rope
                        ? {
                              x: you.x - Math.cos(you.face) * 0.3,
                              y: you.y + you.air + 0.28,
                              z: you.z + Math.sin(you.face) * 0.3,
                          }
                        : undefined
                }
                turn={() => you.face + Math.PI / 2}
            >
                <mesh geometry={rope} material={cloth} />
            </Thing>
            <Thing
                street={street}
                at={() =>
                    run.hangs
                        ? { x: AT.rope.x, y: SECOND.y, z: -4.85 }
                        : undefined
                }
                size={() => (THIRD.y - SECOND.y) / 1.35}
            >
                <mesh geometry={hanging} material={cloth} />
            </Thing>
            <Thing
                street={street}
                at={() => (run.bag ? { ...AT.bag, y: 0 } : undefined)}
                shade={0.5}
            >
                <mesh geometry={bag} material={cloth} />
            </Thing>
            <mesh geometry={cake} material={cloth} position={[1, 0.82, -8.5]} />
            <mesh
                geometry={biscuit}
                material={cloth}
                position={[AT.na.x, AT.na.y, AT.na.z]}
            />
            <Hen
                street={street}
                size={() => 4.6}
                at={() => {
                    const { hen } = run;
                    if (hen === undefined) return;
                    const k = Math.min(1, hen / 1.8);
                    return {
                        x: AT.hen.x - 0.4,
                        y: 0,
                        z: AT.hen.z - 7 + k * 7.6,
                        face: -0.1,
                        stride: k < 1 ? hen * 7 : undefined,
                        pecks: Math.max(0, Math.min(0.35, (hen - 1.9) * 0.5)),
                    };
                }}
            />
            <Sparks
                street={street}
                at={() =>
                    run.pose
                        ? { x: you.x, y: you.y + 0.9, z: you.z }
                        : undefined
                }
                since={() => street.run.walk.clock % 1.1}
            />
        </>
    );
}
