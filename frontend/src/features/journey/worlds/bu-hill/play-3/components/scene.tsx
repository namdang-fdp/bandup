import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { TorusGeometry, type Group, type Mesh } from 'three';
import { C } from '@/features/town/kit/draw';
import type { StreetState } from '../../../../street/engine/state';
import { ball, INK, make } from '../../../../street/engine/models';
import { Door } from '../../place/door';
import { Folk } from '../../place/folks';
import { Kiki } from '../../place/kiki';
import { At } from '../../place/things';
import {
    BOTTLE,
    BOWL,
    CLIMB,
    FENCE,
    FOLDERS,
    LADDERS,
    LUNCH,
    TINS,
    WALL,
    YARD_CLOCK,
} from '../data/map';
import type { FolderId } from '../data/talk';
import type { YardRun } from '../engine/run';

type Props = { street: StreetState<YardRun> };
const FOLDER_COLORS: Record<FolderId, string> = {
    map: C.blue,
    duck: C.sun,
    list: C.pink,
    news: C.teal,
};
const build = () => ({
    tin: make((b) => {
        b.cyl(0.075, 0.075, 0.17, '#b6c2cc', 0, 0, 0, { sides: 16 });
        b.cyl(0.078, 0.078, 0.08, '#d9533f', 0, 0.045, 0, { sides: 16 });
    }),
    ladder: make((b) => {
        for (const lean of [-1, 1]) {
            for (const z of [-0.2, 0.2])
                b.box(0.05, 1.75, 0.05, '#e6a75a', lean * 0.19, 0, z, {
                    rot: [0, 0, lean * 0.2],
                });
            if (lean > 0)
                for (let i = 1; i < 6; i++)
                    b.box(
                        0.05,
                        0.035,
                        0.4,
                        '#c98442',
                        0.36 - i * 0.06,
                        i * 0.29,
                        0,
                    );
        }
        b.box(0.24, 0.05, 0.46, '#c98442', 0, 1.7, 0);
    }),
    stone: make((b) =>
        b.add(ball(0.09, 8), '#8f8599', { scale: [1.2, 0.8, 1] }),
    ),
    bowl: make((b) => {
        b.cyl(0.17, 0.11, 0.1, C.pink, 0, 0, 0, { sides: 18 });
        b.cyl(0.14, 0.14, 0.02, '#c98d3a', 0, 0.09, 0, { sides: 16 });
    }),
    bottle: make((b) => {
        b.cyl(0.08, 0.08, 0.26, '#79c4e8', 0, 0, 0, { sides: 14 });
        b.cyl(0.04, 0.05, 0.08, C.cream, 0, 0.26, 0, { sides: 12 });
    }),
    lunch: make((b) => {
        b.box(0.34, 0.15, 0.24, '#f08a3c', 0, 0, 0);
        b.box(0.36, 0.05, 0.26, C.cream, 0, 0.15, 0);
        b.box(0.14, 0.02, 0.03, INK, 0, 0.2, 0);
    }),
    paper: make((b) => {
        b.box(0.34, 0.42, 0.012, C.cream, 0, 0, 0);
        for (const [i, w] of [0.24, 0.18, 0.22, 0.14].entries())
            b.box(w, 0.018, 0.004, '#8f7fb0', -0.02, 0.08 + i * 0.075, 0.009);
    }),
    hand: make((b) => b.box(0.035, 0.24, 0.02, INK, 0, 0, 0)),
    minute: make((b) => b.box(0.022, 0.31, 0.02, C.pink, 0, 0, 0)),
    bell: make((b) => b.add(new TorusGeometry(0.06, 0.03, 8, 16), C.sun)),
});
const buildFolder = (color: string) =>
    make((b) => {
        b.box(0.4, 0.05, 0.3, color, 0, 0, 0);
        b.box(0.36, 0.03, 0.28, C.cream, 0.01, 0.045, 0.01);
        b.box(0.4, 0.02, 0.3, color, 0, 0.075, 0, { rot: [0.05, 0, 0] });
    });

function Clock({ street, parts }: Props & { parts: ReturnType<typeof build> }) {
    const long = useRef<Mesh>(null);
    const short = useRef<Mesh>(null);
    useFrame(() => {
        const { minute } = street.run.game;
        long.current?.rotation.set(0, 0, -(minute / 60) * Math.PI * 2);
        short.current?.rotation.set(
            0,
            0,
            -((4 + minute / 60) / 12) * Math.PI * 2,
        );
    });
    const { cloth } = street.materials;
    return (
        <group position={[YARD_CLOCK.x, YARD_CLOCK.y, YARD_CLOCK.z + 0.07]}>
            <mesh ref={short} geometry={parts.hand} material={cloth} />
            <mesh ref={long} geometry={parts.minute} material={cloth} />
        </group>
    );
}
function Ladder({
    street,
    parts,
    i,
}: Props & { parts: ReturnType<typeof build>; i: 0 | 1 }) {
    const group = useRef<Group>(null);
    useFrame(() => {
        const t = street.run.fell;
        const k = t === undefined ? 0 : Math.min(1, t * 2.4) ** 2;
        // Away from each other, so the way is free
        group.current?.rotation.set(
            0,
            i ? -0.45 : 0.45,
            (i ? -1 : 1) * k * 1.35,
            'YXZ',
        );
    });
    return (
        <group ref={group} position={[LADDERS[i].x, 0, LADDERS[i].z]}>
            <mesh geometry={parts.ladder} material={street.materials.cloth} />
        </group>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const [parts] = useState(build);
    const [covers] = useState(() =>
        Object.entries(FOLDER_COLORS).map(([id, color]) => ({
            id: id as FolderId,
            geometry: buildFolder(color),
        })),
    );
    const { cloth } = street.materials;
    const { game } = run;
    return (
        <>
            <Folk street={street as never} who="binh" />
            <Kiki
                street={street}
                at={() => {
                    if (!run.kikiThere) return undefined;
                    const { kiki, guard } = run;
                    const clock = run.walk.clock;
                    return {
                        ...kiki,
                        eats:
                            guard.phase === 'eat' ||
                            (guard.phase === 'preen' && !run.hook && !run.busy),
                        tilt:
                            guard.phase === 'look' || guard.phase === 'stare'
                                ? Math.sin(clock * 2.5) * 0.3
                                : 0,
                        size: run.inCab ? 1.1 : 1.35,
                    };
                }}
            />
            <Clock street={street} parts={parts} />
            <Ladder street={street} parts={parts} i={0} />
            <Ladder street={street} parts={parts} i={1} />
            {TINS.map((at, i) => (
                <group key={i} position={[at.x, 0, at.z]}>
                    <mesh geometry={parts.tin} material={cloth} />
                    <mesh
                        geometry={parts.tin}
                        material={cloth}
                        position={[0.18, 0.075, 0.06]}
                        rotation={[0, 0.5, Math.PI / 2]}
                    />
                    <mesh
                        geometry={parts.tin}
                        material={cloth}
                        position={[-0.06, 0, 0.19]}
                    />
                </group>
            ))}
            {[-0.55, -0.2, 0.15, 0.5].map((dz, i) => (
                <At
                    key={dz}
                    at={() => ({
                        x: FENCE.x + 0.12,
                        y: 1.02 + (i % 2) * 0.05,
                        z: CLIMB.z + dz,
                        tilt: Math.sin(run.walk.clock * 2 + i) * 0.1,
                    })}
                >
                    <mesh geometry={parts.tin} material={cloth} />
                </At>
            ))}
            <At at={() => run.stone()}>
                <mesh geometry={parts.stone} material={cloth} />
            </At>
            <At at={() => BOWL}>
                <mesh geometry={parts.bowl} material={cloth} />
            </At>
            <At at={() => ({ x: WALL.x, y: 1.2, z: WALL.z })}>
                <mesh geometry={parts.bell} material={cloth} visible={false} />
            </At>
            <mesh
                geometry={parts.paper}
                material={cloth}
                position={[BOWL.x + 0.5, 0.82, -0.53]}
            />
            <mesh
                geometry={parts.bottle}
                material={cloth}
                position={[BOTTLE.x, BOTTLE.y, BOTTLE.z]}
            />
            <mesh
                geometry={parts.lunch}
                material={cloth}
                position={[LUNCH.x, LUNCH.y, LUNCH.z]}
            />
            {covers.map(({ id, geometry }) => (
                <At
                    key={id}
                    at={() =>
                        game.searched.includes(id)
                            ? undefined
                            : {
                                  ...FOLDERS[id],
                                  y: FOLDERS[id].y - 0.05,
                                  tilt: id === 'news' ? -0.9 : 0,
                              }
                    }
                >
                    <mesh geometry={geometry} material={cloth} />
                </At>
            ))}
            <Door
                street={street}
                house={1}
                open={() => (run.slammed ? 0 : 1)}
            />
        </>
    );
}
