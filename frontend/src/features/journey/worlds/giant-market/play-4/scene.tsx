import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import type { StreetState } from '../../../street/engine/state';
import { buildCake } from '../play-1/models';
import { Hen } from '../place/animals';
import { Crowd } from '../place/guests';
import { Sparks, Thing, Wand } from '../place/magic';
import { Page } from '../place/page';
import { HallRoof } from '../place/roof';
import { Someone } from '../place/someone';
import { AT, DOOR, GATE, ROPE } from './map';
import * as models from './models';
import { DROP, type FallingRun, type Half } from './run';

type Props = { street: StreetState<FallingRun> };

/** Two boards that go back into the wall, a rope that grows, and a gate. */
function Ways({ street }: Props) {
    const { run, materials } = street;
    const [board] = useState(models.buildBoard);
    const [{ rope, end }] = useState(models.buildRope);
    const [gates] = useState(() => [models.buildGate(1), models.buildGate(-1)]);
    const boards = useRef<(Mesh | null)[]>([]);
    const line = useRef<Mesh>(null);
    const knot = useRef<Mesh>(null);
    const leaves = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        const { now } = run;
        boards.current.forEach((one, i) => {
            if (one) one.scale.x = (i ? -1 : 1) * now.board;
        });
        const long = models.ropeLong(now.rope);
        if (line.current) line.current.scale.y = long;
        if (knot.current) {
            knot.current.position.y = ROPE.y + long;
            knot.current.rotation.y = street.calm
                ? 0
                : Math.sin(clock.elapsedTime * 2) * 0.5;
        }
        leaves.current.forEach((one, i) => {
            if (one) one.rotation.y = (i ? 1 : -1) * now.gate * 1.75;
        });
    });
    const { cloth } = materials;
    return (
        <>
            {[DOOR.x0, DOOR.x1].map((x, i) => (
                <group key={x} position={[x, 0, DOOR.z]}>
                    <mesh
                        ref={(mesh) => {
                            boards.current[i] = mesh;
                        }}
                        geometry={board}
                        material={cloth}
                    />
                </group>
            ))}
            <mesh
                ref={line}
                geometry={rope}
                material={cloth}
                position={[ROPE.x, ROPE.y, ROPE.z]}
            />
            <mesh
                ref={knot}
                geometry={end}
                material={cloth}
                position={[ROPE.x, ROPE.y, ROPE.z]}
            />
            {[GATE.x0, GATE.x1].map((x, i) => (
                <mesh
                    key={x}
                    ref={(mesh) => {
                        leaves.current[i] = mesh;
                    }}
                    geometry={gates[i]}
                    material={cloth}
                    position={[x, 0, GATE.z]}
                />
            ))}
        </>
    );
}

/** What people brought back: it grows a little when you stand at it. */
function Wares({ street }: Props) {
    const { run, materials } = street;
    const [wares] = useState(() =>
        models.WARES.map(([at, build, leans]) => [at, build(), leans] as const),
    );
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
        const near = run.note && run.walk.near?.id;
        group.current?.children.forEach((child, i) => {
            const mine = near === ['shoes', 'scarf', 'button'][i];
            child.scale.setScalar(
                mine && !street.calm
                    ? 1.07 + Math.sin(clock.elapsedTime * 5) * 0.02
                    : 1,
            );
        });
    });
    return (
        <group ref={group}>
            {wares.map(([{ x, y, z }, geometry, leans]) => (
                <mesh
                    key={x}
                    geometry={geometry}
                    material={materials.cloth}
                    position={[x, y + leans * 0.82, z]}
                    rotation={[leans * 1.2, leans * 0.5, 0]}
                />
            ))}
        </group>
    );
}

/** A lamp on its way down: first its shadow, then the noise. */
function Drop({ street }: Props) {
    const { run, materials } = street;
    const [lamp] = useState(models.buildLamp);
    const [shards] = useState(models.buildShards);
    const down = DROP.warns + DROP.falls;
    return (
        <>
            <Thing
                street={street}
                shade={0.75}
                at={() => {
                    const { drop, high } = run;
                    if (!drop || drop.since >= down) return;
                    const k = Math.max(0, drop.since - DROP.warns) / DROP.falls;
                    const wobble = street.calm
                        ? 0
                        : Math.sin(drop.since * 38) * 0.05;
                    return {
                        x: drop.x + wobble * (k ? 0 : 1),
                        y: (high + 0.1) * (1 - k * k) + 0.2,
                        z: drop.z,
                    };
                }}
            >
                <mesh geometry={lamp} material={materials.bright} />
            </Thing>
            <Thing
                street={street}
                at={() => {
                    const { drop } = run;
                    return drop && drop.since >= down
                        ? { x: drop.x, y: 0, z: drop.z }
                        : undefined;
                }}
            >
                <mesh geometry={shards} material={materials.cloth} />
            </Thing>
        </>
    );
}

/** Each half in one paw. The one that has heard its word shines. */
export function Held({ street }: Props) {
    const own = useRef<Group>(null);
    useFrame(({ clock }) => {
        own.current?.children.forEach((child, i) => {
            const half: Half = i ? 'blue' : 'yellow';
            const mine = street.run.glows?.half === half;
            child.scale.setScalar(
                mine
                    ? 1.7 +
                          (street.calm
                              ? 0
                              : Math.sin(clock.elapsedTime * 9) * 0.12)
                    : 1,
            );
        });
    });
    return (
        <group ref={own}>
            <group position={[0.06, 0, 0]}>
                <Wand street={street} half="yellow" />
            </group>
            <group position={[-0.16, 0.12, 0]}>
                <Wand street={street} half="blue" />
            </group>
        </group>
    );
}

export function Scene({ street }: Props) {
    const { run, materials } = street;
    const { people, guests } = run;
    const [cake] = useState(buildCake);
    const [carrot] = useState(models.buildCarrot);
    const [box] = useState(models.buildBox);
    const [books] = useState(() => [
        models.buildBook(false),
        models.buildBook(true),
    ]);
    const [notice] = useState(models.buildNotice);
    const { cloth } = materials;
    /** Out of the book, up over the roofs, as wide as the sky. */
    const flies = () => Math.min(1, (run.page ?? 0) / 3);
    return (
        <>
            {(['phuc', 'nga', 'long'] as const).map((who) => (
                <Someone
                    key={who}
                    street={street}
                    who={who}
                    at={() => people.at(who)}
                    mood={() => people.moods[who]}
                />
            ))}
            <Someone
                street={street}
                who="na"
                at={() => people.at('na')}
                mood={() => people.moods.na}
                size={() => run.now.na}
            />
            <Crowd street={street} guests={() => guests} count={10} />
            <Ways street={street} />
            <Wares street={street} />
            <Drop street={street} />
            <HallRoof
                street={street}
                height={() => run.roof}
                light={() => run.lamps}
                shakes={() => run.shakes}
            />
            {/* His cake, which will not leave his arms */}
            <Thing
                street={street}
                at={() => {
                    const phuc = people.at('phuc');
                    return (
                        phuc && {
                            x: phuc.x + Math.sin(phuc.face) * 0.62,
                            y: 0.82,
                            z: phuc.z + Math.cos(phuc.face) * 0.62,
                        }
                    );
                }}
                size={() => 1.15}
            >
                <mesh geometry={cake} material={cloth} />
            </Thing>
            <Thing
                street={street}
                at={() => run.carrot && { ...run.carrot, y: 0 }}
                size={() => 1.35}
                shade={0.5}
            >
                <mesh geometry={carrot} material={cloth} />
            </Thing>
            <Hen
                street={street}
                size={() => 0.85}
                at={() => ({
                    ...(run.high < 1 && !run.falls ? AT.yardHen : AT.hen),
                    y: 0,
                    face: 0.6,
                    pecks: 0,
                })}
            />
            <Thing
                street={street}
                at={() => {
                    const long = people.at('long');
                    return run.paper && long
                        ? { x: long.x - 0.1, y: 0.95, z: long.z + 0.5 }
                        : undefined;
                }}
            >
                <mesh geometry={box} material={cloth} />
            </Thing>
            {books.map((geometry, i) => (
                <Thing
                    key={i}
                    street={street}
                    at={() => (run.book === i ? AT.book : undefined)}
                    turn={() => 0.2}
                >
                    <mesh geometry={geometry} material={cloth} />
                </Thing>
            ))}
            <Thing
                street={street}
                at={() =>
                    run.posted || run.puts === 2
                        ? { x: AT.notice.x, y: 0.9, z: GATE.z + 0.12 }
                        : undefined
                }
                size={() => 1.5}
            >
                <mesh geometry={notice} material={cloth} />
            </Thing>
            <Page
                street={street}
                at={() => {
                    if (run.page === undefined) return;
                    const k = flies();
                    const ease = k * k * (3 - 2 * k);
                    return {
                        x: AT.book.x + (13.4 - AT.book.x) * ease,
                        y: 1 + Math.sin(k * 1.57) * 1.6,
                        z: AT.book.z + (6 - AT.book.z) * ease,
                    };
                }}
                size={() => 0.4 + flies() ** 2 * 11.6}
                look={() => 'sad'}
                lean={() => (1 - flies()) * -1.2}
                turn={() => (1 - flies()) * 5}
            />
            <Sparks
                street={street}
                at={() => run.magic}
                since={() => run.magic?.since ?? 9}
            />
            <Sparks
                street={street}
                bubbles
                at={() => {
                    const { x, y, z } = run.walk.you;
                    return { x, y: y + 0.6, z };
                }}
                since={() => run.wrongs}
            />
        </>
    );
}
