import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { PlaneGeometry, type Group, type Mesh } from 'three';
import { C } from '@/features/town/engine/palette';
import { INK, make } from '../../../../street/engine/models';
import type { StreetState } from '../../../../street/engine/state';
import { PAINT } from '../../place/carriages';
import { Glove } from '../../place/components/hands';
import { Rider } from '../../place/components/riders';
import { Train } from '../../place/components/train';
import {
    buildPebble,
    buildScrew,
    buildSuitcase,
} from '../../place/engine/models';
import { CLOCK } from '../../place/map';
import { PAPERS, type ChainRun } from '../engine/run';
import { SLIDERS, sliderAt, TROLLEY } from '../logic/game';

type Props = { street: StreetState<ChainRun> };
const ALL = ['quang', 'khoa', 'an', 'vy'] as const;

/** What you read next. */
function Paper({ street }: Props) {
    const root = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            b.box(0.34, 0.44, 0.02, '#fffaf0', 0, -0.22, 0);
            for (let i = 0; i < 4; i++)
                b.box(
                    i === 3 ? 0.14 : 0.24,
                    0.025,
                    0.01,
                    INK,
                    i === 3 ? -0.05 : 0,
                    0.12 - i * 0.08,
                    0.012,
                );
        }),
    );
    useFrame(({ clock }) => {
        const { game, reel, reads } = street.run;
        const at = PAPERS[game.links];
        if (!root.current) return;
        root.current.visible =
            game.stage === 'trace' && !reel && !reads && !!at;
        if (!at) return;
        root.current.position.set(at.x, at.y, at.z);
        root.current.rotation.set(
            -0.35,
            street.calm ? 0.2 : Math.sin(clock.elapsedTime * 1.6) * 0.3,
            0.08,
        );
    });
    return (
        <group ref={root}>
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}

/** What is in the way on the run. */
function Hurdles({ street }: Props) {
    const [parts] = useState(() => ({
        suitcase: buildSuitcase(),
        trolley: make((b) => {
            b.box(0.5, 0.08, 3.2, PAINT.gold, 0, 0.14, 0);
            for (const z of [-1.3, 0, 1.3]) {
                b.cyl(0.1, 0.1, 0.06, INK, -0.2, 0.06, z, {
                    rot: [0, 0, Math.PI / 2],
                    sides: 10,
                });
                b.cyl(0.1, 0.1, 0.06, INK, 0.2, 0.06, z, {
                    rot: [0, 0, Math.PI / 2],
                    sides: 10,
                });
            }
            for (const [i, z] of [-1.1, -0.4, 0.35, 1.1].entries())
                b.box(0.4, 0.14, 0.5, i % 2 ? C.cream : '#e98a9c', 0, 0.22, z);
        }),
        line: new PlaneGeometry(0.5, 3).rotateX(-Math.PI / 2),
    }));
    const root = useRef<Group>(null);
    const bags = useRef<(Mesh | null)[]>([]);
    useFrame(() => {
        if (!root.current) return;
        const { race, walk, ends, game } = street.run;
        root.current.visible =
            game.stage === 'race' && !ends && race?.chance === 'screw';
        bags.current.forEach((bag, i) => {
            const { x, z } = sliderAt(i, walk.clock);
            bag?.position.set(x, 0, z);
        });
    });
    const { cloth } = street.materials;
    return (
        <group ref={root} visible={false}>
            <mesh
                geometry={parts.trolley}
                material={cloth}
                position={[TROLLEY.x, 0, TROLLEY.z]}
            />
            {SLIDERS.map(({ x }, i) => (
                <group key={x}>
                    {/* Where it slides */}
                    <mesh
                        geometry={parts.line}
                        position={[x, 0.03, 0.35]}
                        layers={1}
                    >
                        <meshBasicMaterial
                            color="#fff0c0"
                            transparent
                            opacity={0.35}
                            depthWrite={false}
                        />
                    </mesh>
                    <mesh
                        ref={(own) => {
                            bags.current[i] = own;
                        }}
                        geometry={parts.suitcase}
                        material={cloth}
                        rotation-y={Math.PI / 2}
                    />
                </group>
            ))}
        </group>
    );
}

export function Scene({ street }: Props) {
    const glove = useRef<Group>(null);
    useFrame(() => {
        if (!glove.current) return;
        const { reel } = street.run;
        glove.current.visible = reel?.moment === 'open' && !reel.back;
    });
    return (
        <>
            <Train street={street} />
            <Paper street={street} />
            <Hurdles street={street} />
            {ALL.map((who) => (
                <Rider
                    key={who}
                    street={street}
                    who={who}
                    see={() => street.run.seen(who)}
                />
            ))}
            <Glove
                street={street}
                place={(group) => {
                    glove.current = group;
                    group?.position.set(
                        CLOCK.x - 0.12,
                        CLOCK.y - 0.02,
                        CLOCK.z + 0.2,
                    );
                    group?.rotation.set(0, 0, 0.5);
                }}
            />
        </>
    );
}

/** The screw, or Pebble. */
export function Held({ street }: Props) {
    const [parts] = useState(() => ({
        ...buildPebble(),
        screw: buildScrew(),
    }));
    const screw = useRef<Mesh>(null);
    const turtle = useRef<Group>(null);
    useFrame(() => {
        const { carries } = street.run;
        if (screw.current) screw.current.visible = !carries;
        if (turtle.current) turtle.current.visible = carries;
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            <mesh
                ref={screw}
                geometry={parts.screw}
                material={bright}
                scale={2}
            />
            <group ref={turtle} rotation-y={0.5} position-y={-0.08}>
                <mesh geometry={parts.body} material={cloth} />
                <mesh geometry={parts.head} material={cloth} />
            </group>
        </>
    );
}
