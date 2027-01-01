import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import type { StreetState } from '../../../street/engine/state';
import { Sparks, Thing } from '../place/magic';
import { Someone } from '../place/someone';
import { AT, BANANAS, BOWL } from './map';
import * as models from './models';
import { reachOf, type BakeryRun } from './run';

type Props = { street: StreetState<BakeryRun> };

function Dough({ street }: Props) {
    const { run, materials, calm } = street;
    const [dough] = useState(models.buildDough);
    const mesh = useRef<Mesh>(null);
    const size = useRef(0);
    useFrame(({ clock }, dt) => {
        const own = mesh.current;
        if (!own) return;
        const here = !run.tale.passed('garlic') && run.dough > 0;
        const want = here ? reachOf(run.dough) : 0;
        size.current +=
            (want - size.current) * (calm ? 1 : Math.min(1, dt * 5));
        own.visible = size.current > 0.05;
        // It breathes
        const time = calm ? 0 : clock.elapsedTime;
        const r = Math.max(0.01, size.current);
        const puff = Math.sin(time * 2.2) * 0.025;
        own.scale.set(
            r * (1 + puff),
            (0.9 + r * 0.42) * (1 - puff),
            r * (1 + puff),
        );
    });
    return (
        <mesh
            ref={mesh}
            geometry={dough}
            material={materials.cloth}
            position={[BOWL.x, 0, BOWL.z]}
        />
    );
}

/** What Bu carries, over its head. */
function Load({ street }: Props) {
    const { run, materials, calm } = street;
    const [things] = useState(() => Object.entries(models.buildCarried()));
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
        const own = group.current;
        if (!own) return;
        const { x, y, z, air, face, stride, pace } = run.walk.you;
        own.visible = !!run.carries;
        own.position.set(
            x,
            y +
                air +
                1.02 +
                Math.abs(Math.cos(stride)) * 0.08 * pace +
                (calm ? 0 : Math.sin(clock.elapsedTime * 2.4) * 0.015),
            z,
        );
        own.rotation.y = face;
        own.children.forEach((child, i) => {
            child.visible = things[i][0] === run.carries;
        });
    });
    return (
        <group ref={group} visible={false}>
            {things.map(([name, thing]) => (
                <mesh key={name} geometry={thing} material={materials.cloth} />
            ))}
        </group>
    );
}

function Magic({ street }: Props) {
    const { run, materials } = street;
    const [all] = useState(models.buildMade);
    return (
        <>
            {all.map(([name, geometry]) => (
                <Thing
                    key={name}
                    street={street}
                    at={() =>
                        run.made?.what === name && !(name === run.carries)
                            ? run.made.at
                            : undefined
                    }
                    turn={() => 0.22}
                    size={() => 1.25}
                >
                    <mesh geometry={geometry} material={materials.cloth} />
                </Thing>
            ))}
            <Sparks
                street={street}
                at={() => run.made?.at}
                since={() => run.made?.since ?? Infinity}
            />
        </>
    );
}

function Bananas({ street }: Props) {
    const { run, materials } = street;
    const [banana] = useState(models.buildBanana);
    return BANANAS.map(({ x, z }, i) => (
        <Thing
            key={`${x},${z}`}
            street={street}
            at={() =>
                run.bananas === 'all' || (run.bananas === 'three' && i < 3)
                    ? { x, y: 0.02, z }
                    : undefined
            }
            turn={() => i * 1.7}
        >
            <mesh geometry={banana} material={materials.cloth} />
        </Thing>
    ));
}

export function Scene({ street }: Props) {
    const { run, materials } = street;
    const { people } = run;
    const [garlic] = useState(models.buildGarlic);
    const [salt] = useState(models.buildSalt);
    const [bowl] = useState(models.buildBowl);
    const [cake] = useState(models.buildCake);
    const [biscuit] = useState(models.buildBiscuit);
    const roll = useRef<Group>(null);
    useFrame(() => {
        if (roll.current && run.garlic)
            roll.current.rotation.x = -run.garlic.turn;
    });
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
                who="long"
                at={() => people.at('long')}
                mood={() => people.moods.long}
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
                size={() => 0.34}
                shade={false}
            />
            <Dough street={street} />
            <Load street={street} />
            <Magic street={street} />
            <Bananas street={street} />
            <Thing
                street={street}
                at={() => {
                    if (!run.mountain) return;
                    const r = reachOf(run.dough);
                    return { ...BOWL, y: (0.9 + r * 0.42) * 0.62 };
                }}
                size={() => 1.3}
            >
                <mesh geometry={salt} material={materials.cloth} />
            </Thing>
            <Thing
                street={street}
                at={() => run.garlic && { ...run.garlic.at, y: 0.62 }}
            >
                <group ref={roll}>
                    <mesh geometry={garlic} material={materials.cloth} />
                </group>
            </Thing>
            <Thing
                street={street}
                at={() =>
                    run.bowl ? { x: BOWL.x, y: 0.02, z: run.bowlZ } : undefined
                }
            >
                <mesh geometry={bowl} material={materials.cloth} />
            </Thing>
            <Thing street={street} at={() => (run.baked ? AT.cake : undefined)}>
                <mesh geometry={cake} material={materials.cloth} />
            </Thing>
            <mesh
                geometry={biscuit}
                material={materials.cloth}
                position={[AT.biscuit.x, AT.biscuit.y, AT.biscuit.z]}
            />
        </>
    );
}
