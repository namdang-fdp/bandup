import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MeshBasicMaterial, type Group, type Mesh } from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { Folk } from '../../place/folks';
import { Kiki } from '../../place/kiki';
import { At, Cat, Ring } from '../../place/things';
import { buildCart } from '../../play-4/components/models';
import { DINNER, people, spots, THINGS, YARD_H, YARD_TABLE } from '../data/map';
import type { SpotId } from '../data/talk';
import type { BossRun } from '../engine/run';
import {
    buildDeck,
    buildDinner,
    buildLid,
    buildLight,
    buildPage,
    buildPot,
    buildRoofs,
    buildSeed,
    buildWires,
    buildYardTable,
} from './models';

type Props = { street: StreetState<BossRun> };
const SEEDS = 10;

/** The lid of the pot, in Bu's paws. */
export function Held({ street }: { street: StreetState }) {
    const [lid] = useState(buildLid);
    return (
        <mesh geometry={lid} material={street.materials.cloth} scale={0.95} />
    );
}

/** A shadow grows, then a seed is there. */
function Seeds({ street }: Props) {
    const [seed] = useState(buildSeed);
    const [shade] = useState(() => buildRoofs().shade);
    const [dark] = useState(
        () =>
            new MeshBasicMaterial({
                color: '#40154f',
                transparent: true,
                opacity: 0.5,
                depthWrite: false,
            }),
    );
    const shadows = useRef<(Mesh | null)[]>([]);
    const falls = useRef<(Mesh | null)[]>([]);
    useFrame(() => {
        const { list } = street.run.seeds;
        for (let i = 0; i < SEEDS; i++) {
            const own = list[i];
            const [shadow, fall] = [shadows.current[i], falls.current[i]];
            if (!shadow || !fall) continue;
            shadow.visible = fall.visible = !!own;
            if (!own) continue;
            const k = Math.min(1, own.time / own.warn);
            shadow.position.set(own.x, 0.03, own.z);
            shadow.scale.set(
                own.r * (0.45 + k * 0.55),
                1,
                own.r * (0.45 + k * 0.55),
            );
            const left = Math.max(0, own.warn - own.time);
            fall.position.set(own.x, 0.3 + left * 7.5, own.z);
            fall.rotation.set(left * 3, own.n, left ? 0.4 : 1.35);
            fall.visible = left < 0.9;
        }
    });
    return Array.from({ length: SEEDS }, (_, i) => (
        <group key={i}>
            <mesh
                ref={(mesh) => {
                    shadows.current[i] = mesh;
                }}
                geometry={shade}
                material={dark}
                layers={1}
                renderOrder={2}
                visible={false}
            />
            <mesh
                ref={(mesh) => {
                    falls.current[i] = mesh;
                }}
                geometry={seed}
                material={street.materials.cloth}
                scale={1.25}
                castShadow
                visible={false}
            />
        </group>
    ));
}

/** Out of the book, up, and away. */
function Pages({ street }: Props) {
    const [page] = useState(buildPage);
    const pages = useRef<(Mesh | null)[]>([]);
    useFrame(() => {
        const { page: t, kiki } = street.run;
        pages.current.forEach((own, i) => {
            if (!own) return;
            own.visible = t < 3.2 && !!kiki;
            if (!own.visible || !kiki) return;
            const way = i - 1;
            own.position.set(
                kiki.x + 0.7 + way * t * 0.8 + Math.sin(t * 3 + i) * 0.35,
                kiki.y + 0.9 + t * 1.15 + i * 0.2,
                kiki.z + 0.5 + t * 0.5,
            );
            own.rotation.set(
                Math.sin(t * 4 + i) * 0.7,
                t * 1.6 + i,
                Math.cos(t * 3 + i) * 0.5,
            );
        });
    });
    return [0, 1, 2].map((i) => (
        <mesh
            key={i}
            ref={(mesh) => {
                pages.current[i] = mesh;
            }}
            geometry={page}
            material={street.materials.cloth}
            scale={1.3}
        />
    ));
}

export function Scene({ street }: Props) {
    const { run } = street;
    const { cloth } = street.materials;
    const [parts] = useState(() => ({
        pot: buildPot(),
        table: buildYardTable(),
        deck: buildDeck(),
        dinner: buildDinner(),
        light: buildLight(),
        wires: buildWires(),
        roofs: buildRoofs(),
        box: buildCart(),
    }));
    const [glow] = useState(
        () => new MeshBasicMaterial({ vertexColors: true }),
    );
    const light = useRef<Mesh>(null);
    const bulbs = useRef<Mesh>(null);
    const red = useRef<Group>(null);
    useFrame(() => {
        const t = street.calm ? 0 : run.walk.clock;
        if (light.current) light.current.visible = run.scene === 'lamp';
        if (bulbs.current) {
            const off = run.phase === 'lost' || run.phase === 'drill';
            (bulbs.current.material as MeshBasicMaterial).color.setScalar(
                off ? 0.35 : 1,
            );
        }
        if (red.current) {
            // Somebody is under it
            const is = run.game.stage === 'roof3' && !run.kiki;
            const k = is ? Math.max(0, Math.sin(t * 2.1)) : 0;
            red.current.rotation.z = Math.sin(t * 17) * 0.05 * k;
            red.current.scale.set(1, 1 + Math.sin(t * 13) * 0.07 * k, 1);
        }
    });
    return (
        <>
            <Folk
                street={street as never}
                who="sau"
                hands={
                    <At
                        at={() =>
                            run.folks.sau?.act === 'hold'
                                ? { x: 0, y: 1.36, z: 0.1 }
                                : undefined
                        }
                    >
                        <mesh
                            geometry={parts.pot}
                            material={cloth}
                            scale={1.25}
                        />
                    </At>
                }
            />
            <Folk street={street as never} who="minh" />
            <Folk street={street as never} who="linh" />
            <Folk street={street as never} who="binh" />
            <Kiki street={street} at={() => run.kiki} />
            <Cat
                street={street}
                at={() => {
                    if (run.isDinner)
                        return {
                            ...DINNER.table,
                            z: DINNER.table.z + 0.2,
                            face: 0.3,
                            act: 'eat',
                        };
                    if (run.scene === 'cat')
                        return {
                            ...YARD_TABLE,
                            y: YARD_H,
                            z: YARD_TABLE.z + 0.15,
                            face: 0.2,
                            act: 'sit',
                        };
                    return {
                        x: people.sau.x - 1.7,
                        z: people.sau.z + 0.5,
                        y: YARD_H,
                        face: 0.7,
                        act: 'lick',
                    };
                }}
            />
            <group position={[YARD_TABLE.x, YARD_H, YARD_TABLE.z]}>
                <mesh geometry={parts.table} material={cloth} />
            </group>
            <At at={() => (run.isDinner ? DINNER.table : undefined)}>
                <mesh geometry={parts.dinner} material={cloth} castShadow />
            </At>
            <mesh ref={light} geometry={parts.light} material={glow} />
            <mesh geometry={parts.deck} material={cloth} receiveShadow />
            <mesh geometry={parts.wires.poles} material={cloth} />
            <mesh ref={bulbs} geometry={parts.wires.bulbs}>
                <meshBasicMaterial vertexColors />
            </mesh>
            <mesh
                geometry={parts.roofs.still}
                material={cloth}
                castShadow
                receiveShadow
            />
            <group ref={red} position={[THINGS.red.x, 0, THINGS.red.z]}>
                <mesh geometry={parts.roofs.red} material={cloth} castShadow />
            </group>
            <mesh
                geometry={parts.roofs.blue}
                material={cloth}
                position={[THINGS.blue.x, 0, THINGS.blue.z]}
                castShadow
            />
            {(Object.keys(spots) as SpotId[]).map((id) => (
                <Ring
                    key={id}
                    street={street}
                    size={0.5}
                    at={() =>
                        !!run.roof?.spots.some((each) => each.id === id) &&
                        !run.kiki &&
                        spots[id]
                    }
                />
            ))}
            {/* The box of Bu, and its lid */}
            <At at={() => run.box}>
                <mesh geometry={parts.box.box} material={cloth} castShadow />
                <At
                    at={() =>
                        run.shows
                            ? { x: 0.72, y: 0.1, z: 0.1, tilt: 1.3 }
                            : { x: 0, y: 0.72, z: 0 }
                    }
                >
                    <mesh geometry={parts.box.lid} material={cloth} />
                </At>
            </At>
            <At
                at={() =>
                    run.slips > 0
                        ? {
                              ...run.walk.you,
                              y: run.walk.you.y + 1.75,
                              face: run.walk.clock * 5,
                          }
                        : undefined
                }
            >
                <mesh geometry={parts.roofs.stars} material={cloth} />
            </At>
            <Seeds street={street} />
            <Pages street={street} />
        </>
    );
}
