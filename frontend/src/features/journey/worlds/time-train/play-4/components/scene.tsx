import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    CylinderGeometry,
    PlaneGeometry,
    SphereGeometry,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import { C } from '@/features/town/engine/palette';
import { INK, make } from '../../../../street/engine/models';
import type { StreetState } from '../../../../street/engine/state';
import { PAINT } from '../../place/carriages';
import { Rider } from '../../place/components/riders';
import { Train } from '../../place/components/train';
import { buildLand, PACE, TILE } from '../../place/engine/land';
import { buildHand, buildLantern } from '../../place/engine/models';
import { LAMP } from '../../place/map';
import { BELL, HOLE, SOUP, UP } from '../data/roof';
import { PLACES, type TornRun } from '../engine/run';
import { DECKS } from '../logic/game';
import type { PlaceId } from '../data/talk';

type Props = { street: StreetState<TornRun> };
const ALL = ['quang', 'khoa', 'an', 'vy'] as const;

/** A page that lies about or flies. */
function Page({ street }: Props) {
    const root = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            b.box(0.4, 0.025, 0.52, '#fffaf0', 0, 0, 0);
            b.box(0.02, 0.03, 0.5, '#e07a8b', -0.13, 0.002, 0);
            for (let i = 0; i < 4; i++)
                b.box(0.24, 0.012, 0.025, INK, 0.03, 0.022, 0.15 - i * 0.1);
        }),
    );
    useFrame(({ clock }) => {
        if (!root.current) return;
        const { first, loose, sheet, game } = street.run;
        const at = first ?? (loose ? sheet : undefined);
        root.current.visible = !!at;
        if (!at) return;
        const time = street.calm ? 0 : clock.elapsedTime;
        const flies = loose && !game.shut;
        root.current.position.set(
            at.x,
            first ? 0.16 : at.y + (flies ? Math.sin(time * 6) * 0.06 : 0),
            at.z,
        );
        root.current.rotation.set(
            0.45 + (flies ? Math.sin(time * 9) * 0.5 : 0),
            0.3 + (flies ? time * 2 : 0),
            flies ? Math.sin(time * 7) * 0.5 : 0,
        );
    });
    return (
        <group ref={root} visible={false}>
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}

/** Where you can look. All the same, or they would tell where the page is. */
function Glints({ street }: Props) {
    const all = useRef<Partial<Record<PlaceId, Mesh | null>>>({});
    const [shape] = useState(() => new TorusGeometry(0.17, 0.035, 8, 24));
    useFrame(({ clock }) => {
        const { places } = street.run;
        const size = street.calm
            ? 1
            : 1 + Math.sin(clock.elapsedTime * 3.4) * 0.14;
        for (const [id, mesh] of Object.entries(all.current)) {
            if (!mesh) continue;
            mesh.visible = places.includes(id as PlaceId);
            mesh.scale.setScalar(size);
        }
    });
    return Object.entries(PLACES).map(([id, { x, y, z }]) => (
        <mesh
            key={id}
            ref={(own) => {
                all.current[id as PlaceId] = own;
            }}
            geometry={shape}
            position={[x, y - 0.25, z - 0.1]}
            rotation-y={0.22}
            layers={1}
        >
            <meshBasicMaterial color="#ffd34f" />
        </mesh>
    ));
}

/** Older than Vy. */
function OldLamp({ street }: Props) {
    const [shape] = useState(buildLantern);
    return (
        <mesh
            geometry={shape}
            material={street.materials.cloth}
            position={[LAMP.x, LAMP.y + 0.78, LAMP.z + 0.1]}
            scale={1.5}
        />
    );
}

/** The land lies lower when you stand on the roof. */
function Below({ street }: Props) {
    const [shape] = useState(buildLand);
    const root = useRef<Group>(null);
    const gone = useRef(0);
    useFrame((_, dt) => {
        if (!root.current) return;
        root.current.visible = street.run.isUp;
        if (street.paused || !street.run.isUp) return;
        gone.current =
            (gone.current +
                (street.calm ? 0.3 : 1.15) * PACE * Math.min(dt, 0.05)) %
            TILE;
        root.current.position.x = gone.current;
    });
    return (
        <group ref={root} visible={false} position-y={-2.3}>
            {[-2, -1, 0, 1, 2, 3].map((i) => (
                <mesh
                    key={i}
                    geometry={shape}
                    material={street.materials.toon}
                    position-x={UP - 12 + i * TILE}
                />
            ))}
        </group>
    );
}

/** Low enough for a soft sign on your head, with a lamp at each part. */
function Bridge({ street }: Props) {
    const root = useRef<Group>(null);
    const [parts] = useState(() => ({
        deck: make((b) => {
            for (const [from, to] of DECKS) {
                const x = -(from + to) / 2;
                const w = to - from;
                b.box(w, 0.4, 7, '#8a7f95', x, 1.25, -0.6);
                b.box(w + 0.1, 0.1, 7.1, '#6d6279', x, 1.65, -0.6);
                for (const z of [-3.7, 2.55])
                    b.box(w * 0.8, 6, 0.7, '#8a7f95', x, -4.7, z);
                // Soft, and yellow and black
                for (let i = 0; i < 6; i++)
                    b.box(
                        0.14,
                        0.34,
                        0.55,
                        i % 2 ? '#ffd34f' : INK,
                        -from + 0.1,
                        1.12,
                        -1.4 + i * 0.55,
                    );
            }
        }),
        lamp: new SphereGeometry(0.2, 14, 10),
    }));
    useFrame(() => {
        if (!root.current) return;
        const { bridge } = street.run;
        root.current.visible = bridge !== undefined;
        if (bridge !== undefined) root.current.position.x = bridge;
    });
    return (
        <group ref={root} visible={false}>
            <mesh geometry={parts.deck} material={street.materials.cloth} />
            {DECKS.map(([from, to]) => (
                <mesh
                    key={from}
                    geometry={parts.lamp}
                    position={[-(from + to) / 2, 1.95, 1.9]}
                    layers={1}
                >
                    <meshBasicMaterial color="#ffef9a" />
                </mesh>
            ))}
        </group>
    );
}

const PUFFS = Array.from({ length: 12 }, (_, i) => i);
/** Steam out of the gap, and a bell that tells when it stops. */
function Crossing({ street }: Props) {
    const puffs = useRef<(Mesh | null)[]>([]);
    const bell = useRef<Mesh>(null);
    const swing = useRef({ rings: 0, t: 9 });
    const power = useRef(0);
    const [parts] = useState(() => ({
        puff: new SphereGeometry(0.34, 10, 8),
        bell: make((b) => {
            b.add(new CylinderGeometry(0.1, 0.24, 0.32, 14), PAINT.gold, {
                pos: [0, -0.2, 0],
            });
            b.add(new SphereGeometry(0.06, 8, 6), INK, { pos: [0, -0.4, 0] });
        }),
    }));
    useFrame(({ clock }, dt) => {
        const { steam, rings } = street.run;
        power.current +=
            ((steam ? 1 : 0) - power.current) * Math.min(1, dt * 7);
        puffs.current.forEach((puff, i) => {
            if (!puff) return;
            const k = (clock.elapsedTime * 0.9 + i / PUFFS.length) % 1;
            puff.visible = power.current > 0.06;
            puff.position.set(
                (HOLE.x0 + HOLE.x1) / 2 + Math.sin(i * 2.3) * 0.35,
                -0.8 + k * 3,
                -1.3 + ((i * 0.53) % 2.6),
            );
            puff.scale.setScalar((0.5 + k) * power.current);
        });
        const now = swing.current;
        if (rings !== now.rings) {
            now.rings = rings;
            now.t = rings ? 0 : 9;
        }
        now.t += dt;
        if (bell.current)
            bell.current.rotation.z =
                Math.sin(now.t * 16) * Math.exp(-now.t * 1.6) * 0.8;
    });
    return (
        <>
            {PUFFS.map((i) => (
                <mesh
                    key={i}
                    ref={(own) => {
                        puffs.current[i] = own;
                    }}
                    geometry={parts.puff}
                    visible={false}
                    layers={1}
                >
                    <meshBasicMaterial
                        color="#ffffff"
                        transparent
                        opacity={0.62}
                        depthWrite={false}
                    />
                </mesh>
            ))}
            <mesh
                ref={bell}
                geometry={parts.bell}
                material={street.materials.bright}
                position={[BELL.x, 1.95, BELL.z + 0.2]}
                scale={1.5}
            />
        </>
    );
}

/** You see it when it is nearly too late: the sign told you before. */
function Spilled({ street }: Props) {
    const root = useRef<Group>(null);
    const [shape] = useState(() =>
        make((b) => {
            const w = SOUP.x1 - SOUP.x0;
            for (let i = 0; i < 7; i++)
                b.cyl(
                    0.42 + (i % 3) * 0.1,
                    0.42 + (i % 3) * 0.1,
                    0.015,
                    i % 2 ? '#e8903c' : '#f0a04a',
                    0.3 + (i * (w - 0.6)) / 6 - w / 2,
                    0.012 + (i % 2) * 0.004,
                    i % 2 ? 0.25 : -0.2,
                    { sides: 18 },
                );
            for (const [x, z] of [
                [-0.5, 0.3],
                [0.6, -0.2],
                [1.1, 0.25],
            ])
                b.box(0.12, 0.06, 0.12, C.leaf, x, 0.03, z);
        }),
    );
    useFrame(() => {
        if (root.current) root.current.visible = street.run.soup;
    });
    return (
        <group
            ref={root}
            visible={false}
            position={[(SOUP.x0 + SOUP.x1) / 2, 0, 0.82]}
        >
            <mesh geometry={shape} material={street.materials.cloth} />
        </group>
    );
}

const LINES = Array.from({ length: 14 }, (_, i) => i);
/** You cannot see wind, only what it draws. */
function Wind({ street }: Props) {
    const all = useRef<(Mesh | null)[]>([]);
    const [shape] = useState(() => new PlaneGeometry(1.7, 0.03));
    useFrame(({ clock }) => {
        const { isUp, you } = street.run;
        all.current.forEach((line, i) => {
            if (!line) return;
            line.visible = isUp && !street.calm;
            const k =
                (clock.elapsedTime * (0.9 + (i % 4) * 0.15) + i * 0.37) % 1;
            line.position.set(
                you.x - 9 + k * 18,
                0.5 + ((i * 0.61) % 2.4),
                -2.2 + ((i * 1.37) % 4.2),
            );
        });
    });
    return LINES.map((i) => (
        <mesh
            key={i}
            ref={(own) => {
                all.current[i] = own;
            }}
            geometry={shape}
            visible={false}
            layers={1}
            rotation-x={-0.5}
        >
            <meshBasicMaterial
                color="#ffffff"
                transparent
                opacity={0.55}
                depthWrite={false}
            />
        </mesh>
    ));
}

/** Both hands of the great clock, under his arm. */
function Hands({ street }: Props) {
    const root = useRef<Group>(null);
    const [parts] = useState(() => [
        buildHand(0.62, 0.09),
        buildHand(0.44, 0.11),
    ]);
    useFrame(() => {
        if (!root.current) return;
        const { carries, people } = street.run;
        const { x, y, z, face } = people.quang;
        root.current.visible = carries && !!street.run.seen('quang');
        root.current.position.set(
            x + Math.cos(face) * 0.36 + Math.sin(face) * 0.14,
            y + 0.75,
            z - Math.sin(face) * 0.36 + Math.cos(face) * 0.14,
        );
        root.current.rotation.y = face;
    });
    return (
        <group ref={root} visible={false}>
            {parts.map((shape, i) => (
                <mesh
                    key={shape.id}
                    geometry={shape}
                    material={street.materials.cloth}
                    rotation-z={i ? 0.5 : -0.25}
                    position-z={i * 0.05}
                />
            ))}
        </group>
    );
}

export function Scene({ street }: Props) {
    return (
        <>
            <Train street={street} />
            <Page street={street} />
            <Glints street={street} />
            <OldLamp street={street} />
            <Below street={street} />
            <Bridge street={street} />
            <Crossing street={street} />
            <Spilled street={street} />
            <Wind street={street} />
            <Hands street={street} />
            {ALL.map((who) => (
                <Rider
                    key={who}
                    street={street}
                    who={who}
                    see={() => street.run.seen(who)}
                />
            ))}
        </>
    );
}
