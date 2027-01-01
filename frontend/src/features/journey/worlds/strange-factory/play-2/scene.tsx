import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { C } from '@/features/town/kit/draw';
import { make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Bolt } from '../kit/bolt';
import { Belt } from '../kit/machines';
import { Puffs } from '../kit/puffs';
import {
    buildSamples,
    buildStations,
    type Sample,
    type StationId,
} from '../kit/stations';
import { buildSheet, TIN } from '../kit/things';
import { BELT as FRAME } from '../place/parts';
import { papers } from './data';
import { LIGHT } from './guard';
import { BELT, HALVES, LEVER, LINE_Z, PRINTER } from './map';
import type { LineRun } from './run';
import { START } from './state';

type Props = { street: StreetState<LineRun> };

function Stations({ street }: Props) {
    const [parts] = useState(buildStations);
    const all = useRef<Partial<Record<StationId, Group | null>>>({});
    useFrame(({ clock }) => {
        const { spots, held, sample } = street.run;
        for (const id of START) {
            const own = all.current[id];
            if (!own) continue;
            const off = own.position.x - spots[id];
            own.position.x = spots[id];
            // The others step aside for the one you push
            const moves = held !== id && Math.abs(off) > 0.004;
            own.position.z +=
                ((moves ? -0.5 : 0) + LINE_Z - own.position.z) * 0.2;
            const works = sample && Math.abs(sample.x - spots[id]) < 1;
            const shakes = (works || held === id) && !street.calm;
            own.rotation.z = shakes
                ? Math.sin(clock.elapsedTime * 30) * 0.008
                : 0;
            own.scale.y =
                works && !street.calm
                    ? 1 + Math.sin(clock.elapsedTime * 18) * 0.02
                    : 1;
        }
    });
    return START.map((id) => (
        <group
            key={id}
            ref={(own) => {
                all.current[id] = own;
            }}
            position={[0, 0, LINE_Z]}
        >
            <mesh geometry={parts[id]} material={street.materials.cloth} />
        </group>
    ));
}

/** What the bottle looks like so far, or the one that tries to lift itself. */
function Samples({ street }: Props) {
    const [parts] = useState(buildSamples);
    const root = useRef<Group>(null);
    const all = useRef<Partial<Record<Sample, Mesh | null>>>({});
    useFrame(() => {
        const own = root.current;
        if (!own) return;
        const { sample, mishap, spots } = street.run;
        const hops =
            mishap?.id === 'lift' && mishap.time < 2.4
                ? mishap.time
                : undefined;
        own.visible = !!sample || hops !== undefined;
        if (!own.visible) return;
        const look = sample?.look ?? 'raw';
        for (const [name, mesh] of Object.entries(all.current))
            if (mesh) mesh.visible = name === look;
        if (sample) {
            own.position.set(sample.x, FRAME.y + 0.04, LINE_Z);
            own.rotation.set(0, 0, look === 'lump' ? -sample.x * 2 : 0);
            return;
        }
        // Up, and down on its side
        const k = hops!;
        own.position.set(
            spots.shape + 1.5,
            k < 1 ? Math.abs(Math.sin(k * Math.PI * 2)) * 0.5 : 0.15,
            LINE_Z + 1.5,
        );
        own.rotation.set(0, 0, k < 1 ? 0 : -Math.min(1, (k - 1) * 4) * 1.5);
    });
    return (
        <group ref={root} scale={1.5} visible={false}>
            {Object.entries(parts).map(([name, shape]) => (
                <mesh
                    key={name}
                    ref={(mesh) => {
                        all.current[name as Sample] = mesh;
                    }}
                    geometry={shape}
                    material={street.materials.cloth}
                />
            ))}
        </group>
    );
}

/** Two halves of the plan, a lever, and what comes out of the printer. */
function Papers({ street }: Props) {
    const [parts] = useState(() => ({
        half: make((b) => {
            b.box(0.5, 0.62, 0.03, '#cfe3f2', 0, 0, 0);
            b.box(0.34, 0.05, 0.04, '#3f74d0', 0, 0.44, 0);
            for (const y of [0.34, 0.26, 0.18])
                b.box(0.3, 0.025, 0.04, '#3f74d0', -0.02, y, 0);
            b.box(0.12, 0.1, 0.08, C.sun, 0, 0.56, 0);
        }),
        sheet: buildSheet(0.7, 0.9),
        lever: make((b) => {
            b.cyl(0.045, 0.045, 0.9, TIN, 0, 0, 0);
            b.cyl(0.11, 0.11, 0.16, C.red, 0, 0.82, 0);
        }),
    }));
    const halves = useRef<Partial<Record<string, Mesh | null>>>({});
    const lever = useRef<Mesh>(null);
    const out = useRef<Mesh>(null);
    const pinned = useRef<Mesh>(null);
    useFrame(({ clock }, dt) => {
        const { game, sample, finale, spots } = street.run;
        const bob = street.calm ? 0 : Math.sin(clock.elapsedTime * 2.6) * 0.06;
        for (const id of ['east', 'west'] as const) {
            const own = halves.current[id];
            if (!own) continue;
            own.visible = !game.halves.includes(id) && game.step === 'plan';
            own.position.y = 0.55 + bob;
        }
        if (lever.current)
            lever.current.rotation.z +=
                ((sample ? -0.8 : 0.6) - lever.current.rotation.z) *
                Math.min(1, dt * 9);
        if (out.current) {
            out.current.visible = finale === 'prints';
            const to = 0.55;
            out.current.position.y +=
                (to - out.current.position.y) * Math.min(1, dt * 1.4);
        }
        if (pinned.current) {
            const paper = papers[game.papers];
            pinned.current.visible = game.step === 'papers';
            if (paper)
                pinned.current.position.set(
                    spots[paper.at],
                    1.55 + bob,
                    LINE_Z + 1,
                );
        }
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            {(['east', 'west'] as const).map((id) => (
                <mesh
                    key={id}
                    ref={(mesh) => {
                        halves.current[id] = mesh;
                    }}
                    geometry={parts.half}
                    material={bright}
                    position={[HALVES[id].x, 0.55, HALVES[id].z]}
                />
            ))}
            <mesh
                ref={lever}
                geometry={parts.lever}
                material={cloth}
                position={[LEVER.x, 0.5, LEVER.z - 0.5]}
            />
            <mesh
                ref={out}
                geometry={parts.sheet}
                material={bright}
                position={[PRINTER.x, 1.5, PRINTER.z + 0.3]}
                visible={false}
            />
            <mesh
                ref={pinned}
                geometry={parts.sheet}
                material={bright}
                scale={0.7}
                visible={false}
            />
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    return (
        <>
            <Stations street={street} />
            <Samples street={street} />
            <Papers street={street} />
            <Belt
                street={street}
                x0={BELT.x0}
                x1={BELT.x1}
                z={BELT.z}
                went={() => run.sample?.x ?? 0}
            />
            <Bolt
                street={street}
                at={() => run.guard.bolt}
                mood={() =>
                    run.finale ? 'happy' : run.doubt ? 'cross' : 'wary'
                }
                light={() =>
                    run.finale || run.guard.phase === 'off'
                        ? { far: 0, half: LIGHT.half }
                        : { ...run.guard.light, red: run.doubt > 1 }
                }
            />
            <Puffs
                street={street}
                jet={() => (run.jet?.wet ? run.jet : undefined)}
                color="#8fd0ee"
            />
            <Puffs
                street={street}
                jet={() => (run.jet && !run.jet.wet ? run.jet : undefined)}
            />
        </>
    );
}
