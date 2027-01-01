import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import type { StreetState } from '../../../street/engine/state';
import { Hen } from '../place/animals';
import { buildWand, Sparks, Thing, Wand } from '../place/magic';
import { Roof } from '../place/roof';
import { Someone } from '../place/someone';
import { ATTIC_ROOF, AT, GAP, MUSHROOM, POTS, SPOON, TABLE } from './map';
import * as models from './models';
import type { TinyRun } from './run';

type Props = { street: StreetState<TinyRun> };

/** The spoon over the gap, and how much of the tile is gone. */
function Bridge({ street }: Props) {
    const { run, materials } = street;
    const [spoon] = useState(models.buildSpoon);
    const [crack] = useState(models.buildCrack);
    const handle = useRef<Mesh>(null);
    const bowl = useRef<Mesh>(null);
    const broken = useRef<Mesh>(null);
    useFrame(() => {
        if (!handle.current || !bowl.current || !broken.current) return;
        const long = run.spoon - models.SPOON_BOWL;
        handle.current.scale.x = long;
        bowl.current.position.x = models.spoonX + long;
        broken.current.visible = run.wider > 0;
        broken.current.scale.x = Math.max(0.01, run.wider);
    });
    return (
        <>
            <mesh
                ref={handle}
                geometry={spoon.handle}
                material={materials.cloth}
                position={[models.spoonX, 0, SPOON.z]}
            />
            <mesh
                ref={bowl}
                geometry={spoon.bowl}
                material={materials.cloth}
                position={[0, 0, SPOON.z]}
            />
            <mesh
                ref={broken}
                geometry={crack}
                material={materials.cloth}
                position={[GAP.x0 + 0.05, 0.005, 0]}
                visible={false}
            />
        </>
    );
}

/** As high as each other, in the end. */
function Heights({ street }: Props) {
    const { run, materials } = street;
    const [mushroom] = useState(models.buildMushroom);
    const [table] = useState(models.buildTable);
    const stem = useRef<Mesh>(null);
    const cap = useRef<Mesh>(null);
    const top = useRef<Mesh>(null);
    useFrame(() => {
        const { high } = run;
        if (stem.current) stem.current.scale.y = high.mushroom - 0.4;
        if (cap.current) cap.current.position.y = high.mushroom;
        if (top.current) top.current.position.y = high.table;
    });
    const { cloth } = materials;
    const [x0, x1, z0, z1] = TABLE.area;
    const { x, z } = MUSHROOM;
    return (
        <>
            <mesh
                ref={stem}
                geometry={mushroom.stem}
                material={cloth}
                position={[x, 0, z]}
            />
            <mesh
                ref={cap}
                geometry={mushroom.cap}
                material={cloth}
                position={[x, 0, z]}
            />
            <mesh
                ref={top}
                geometry={table}
                material={cloth}
                position={[(x0 + x1) / 2, 0, (z0 + z1) / 2]}
            />
        </>
    );
}

const COLORS = {
    pot25: '#e88aa8',
    pot40: '#8f67b8',
    pot15: '#4fa8a0',
} as const;
function Pots({ street }: Props) {
    const { run, materials, calm } = street;
    const [pots] = useState(() =>
        Object.entries(COLORS).map(
            ([id, color]) =>
                [
                    POTS[id as keyof typeof POTS],
                    models.buildPot(color, id === 'pot15'),
                ] as const,
        ),
    );
    const all = useRef<Group>(null);
    useFrame(({ clock }) => {
        // Somebody in there trembles.
        const pot = all.current?.children[2];
        if (pot)
            pot.rotation.z =
                run.hidden && !calm
                    ? Math.sin(clock.elapsedTime * 34) * 0.03
                    : 0;
    });
    return (
        <group ref={all}>
            {pots.map(([{ x, z }, geometry]) => (
                <mesh
                    key={z}
                    geometry={geometry}
                    material={materials.cloth}
                    position={[x, 0, z]}
                />
            ))}
        </group>
    );
}

/** Both halves, in front of you, when it has broken. */
function Halves({ street }: Props) {
    const { run, materials } = street;
    const [halves] = useState(() => [buildWand('yellow'), buildWand('blue')]);
    return halves.map((geometry, i) => (
        <Thing
            key={i}
            street={street}
            at={() => {
                if (!run.broken) return;
                const { x, y, z } = run.walk.you;
                return {
                    x: x + (i ? -0.5 : 0.5),
                    y: y + 1.45 + (i ? 0.05 : 0.02),
                    z: z + 0.25,
                };
            }}
            turn={() => 0.2}
            size={() => 1.15}
        >
            <mesh
                geometry={geometry}
                material={materials.bright}
                rotation-z={i ? 0.5 : -0.7}
            />
        </Thing>
    ));
}

export function Held({ street }: Props) {
    const own = useRef<Group>(null);
    useFrame(() => {
        if (own.current) own.current.visible = !street.run.broken;
    });
    return (
        <group ref={own}>
            <Wand street={street} />
        </group>
    );
}

export function Scene({ street }: Props) {
    const { run, materials } = street;
    const { people } = run;
    const [egg] = useState(models.buildEgg);
    return (
        <>
            <Someone
                street={street}
                who="na"
                at={() => people.at('na')}
                mood={() => people.moods.na}
                // Under the hen nobody sees more than her head.
                size={() => (run.sits ? 1.15 : 1)}
            />
            <Someone
                street={street}
                who="long"
                at={() => people.at('long')}
                mood={() => people.moods.long}
                size={() => (run.walk.you.x > 100 ? 7 : 1)}
                shade={false}
            />
            <Bridge street={street} />
            <Heights street={street} />
            <Pots street={street} />
            <Halves street={street} />
            <mesh
                geometry={egg}
                material={materials.cloth}
                position={[AT.egg.x, 2.4, AT.egg.z]}
            />
            <Hen
                street={street}
                size={() => run.hen?.size ?? 1}
                at={() => {
                    const { hen } = run;
                    if (!hen) return;
                    const { x, z } = hen;
                    const ground = x > AT.corner.x - 8 && x < AT.desk.x - 20;
                    return {
                        ...hen,
                        y: (ground ? 2.4 : 0) - (run.sits ? 0.9 : 0),
                        x,
                        z,
                    };
                }}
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
                since={() => run.bubbles}
            />
            <Roof
                street={street}
                at={[AT.attic.x + 0.6, 0]}
                size={[7, 4]}
                height={() => (run.attic > 0 ? ATTIC_ROOF : undefined)}
            />
            <Roof
                street={street}
                at={[45.4, -8.6]}
                size={[10, 8]}
                height={() => run.roof}
                shakes={() => run.shakes}
            />
        </>
    );
}
