import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    CircleGeometry,
    MeshBasicMaterial,
    PlaneGeometry,
    type Group,
    type Mesh,
} from 'three';
import type { StreetState } from '../../../../street/engine/state';
import { Rider } from '../../place/components/riders';
import {
    buildHand,
    buildHourglass,
    buildPebble,
} from '../../place/engine/models';
import { trainPictures } from '../../place/engine/pictures';
import {
    BELT,
    BENCH,
    CLOCK,
    DEEP,
    READS,
    SHORE,
    SPOTS,
    WIDE,
} from '../data/map';
import {
    buildApple,
    buildArrow,
    buildCarpet,
    buildColumn,
    buildFace,
    buildHeap,
    buildLampLight,
    buildPaper,
    buildPiece,
    buildRing,
    buildSea,
    buildWave,
} from '../engine/models';
import { COLUMN, type BossRun } from '../engine/run';

type Props = { street: StreetState<BossRun> };
const WHO = ['quang', 'khoa', 'an'] as const;
/** So that he touches the ceiling. */
const SIZE = 6.5;
const TURN = Math.PI * 2;

/** He turns, but his face never does. */
function Giant({ street }: Props) {
    const [parts] = useState(buildHourglass);
    const [face] = useState(buildFace);
    const [hands] = useState(() => [
        buildHand(0.2, 0.03),
        buildHand(0.15, 0.036),
    ]);
    const root = useRef<Group>(null);
    const body = useRef<Group>(null);
    const mouth = useRef<Mesh>(null);
    const low = useRef<Mesh>(null);
    const high = useRef<Mesh>(null);
    const held = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!root.current || !body.current) return;
        const { run } = street;
        const { giant, small, sand, turned, isOnBeach, phase } = run;
        const time = street.calm ? 0 : clock.elapsedTime;
        const runs = phase === 'run' || phase === 'back' || phase === 'grab';
        const size = SIZE * (runs ? 0.52 : 1) * (1 - small * 0.72);
        root.current.visible = !isOnBeach;
        root.current.scale.setScalar(size);
        const hop = runs ? Math.abs(Math.sin(time * 7)) * 0.35 : 0;
        root.current.position.set(giant.x, 0.33 * size + hop, giant.z);
        root.current.rotation.y = runs ? 0.5 : 0.1;
        root.current.rotation.z = runs ? Math.sin(time * 7) * 0.08 : 0;
        if (!isOnBeach)
            street.setHead('hourglass', {
                x: giant.x,
                y: 0.5 * size,
                z: giant.z + 0.8,
                seen: true,
            });
        else {
            const last = street.heads.get('hourglass');
            if (last) street.setHead('hourglass', { ...last, seen: false });
        }
        // Slow at first, and then all at once
        const whole = Math.floor(turned);
        const part = turned - whole;
        body.current.rotation.z =
            (whole + part * part * (3 - 2 * part)) * Math.PI;
        low.current?.scale.setScalar(Math.max(0.05, 0.3 + sand * 0.7));
        high.current?.scale.setScalar(Math.max(0.05, 1 - sand * 0.9));
        if (held.current) held.current.visible = run.holds;
        if (!mouth.current) return;
        const talks = street.speaks('hourglass');
        const yawns = Math.max(0, Math.sin((time % 7) * 1.1 - 4.6)) ** 2;
        const open = talks
            ? 0.5 + Math.abs(Math.sin(time * 9)) * 0.5
            : 0.16 + yawns * 1.1;
        mouth.current.scale.set(0.8 + yawns * 0.2, open, 1);
    });
    const { cloth, bright } = street.materials;
    return (
        <group ref={root}>
            <group ref={body}>
                <mesh geometry={parts.frame} material={cloth} />
                <mesh
                    ref={low}
                    geometry={parts.sand}
                    material={bright}
                    position-y={-0.245}
                    rotation-x={Math.PI}
                />
                <mesh
                    ref={high}
                    geometry={parts.sand}
                    material={bright}
                    position-y={0.015}
                />
                <mesh geometry={parts.glass} layers={1}>
                    <meshBasicMaterial
                        color="#d9f1ff"
                        transparent
                        opacity={0.3}
                        depthWrite={false}
                    />
                </mesh>
            </group>
            <mesh geometry={face.eyes} material={cloth} />
            <mesh
                ref={mouth}
                geometry={face.mouth}
                material={cloth}
                position={[0, 0.088, 0.088]}
            />
            <group ref={held}>
                {hands.map((shape, i) => (
                    <mesh
                        key={shape.id}
                        geometry={shape}
                        material={cloth}
                        position={[i ? 0.2 : -0.2, 0, 0.06]}
                        rotation-z={i ? -0.7 : 0.7}
                    />
                ))}
            </group>
        </group>
    );
}

/** It rises from the floor: that is how much time you have. */
function Sand({ street }: Props) {
    const root = useRef<Mesh>(null);
    const [shape] = useState(() => new PlaneGeometry(WIDE, DEEP * 2, 1, 1));
    useFrame(() => {
        if (!root.current) return;
        const { sand } = street.run;
        root.current.visible = sand > 0.01;
        root.current.position.y = 0.05 + sand * 0.55;
    });
    return (
        <mesh
            ref={root}
            geometry={shape}
            position={[WIDE / 2, 0, 0]}
            rotation-x={-Math.PI / 2}
            layers={1}
        >
            <meshBasicMaterial
                color="#f0b445"
                transparent
                opacity={0.42}
                depthWrite={false}
            />
        </mesh>
    );
}

/** Blue and dry, red and wet. */
function Carpets({ street }: Props) {
    const [all] = useState(() => [
        { at: SPOTS.blue, shape: buildCarpet('#4a86d0', false) },
        { at: SPOTS.wet, shape: buildCarpet('#d8405a', true) },
    ]);
    const root = useRef<Group>(null);
    useFrame(() => {
        const { sand } = street.run;
        if (root.current) root.current.position.y = sand && 0.06 + sand * 0.55;
    });
    return (
        <group ref={root}>
            {all.map(({ at, shape }) => (
                <mesh
                    key={shape.id}
                    geometry={shape}
                    material={street.materials.cloth}
                    position={[at.x, 0, at.z]}
                />
            ))}
        </group>
    );
}

const COLUMNS = [0, 1, 2, 3, 4];
/** A shadow, then the sand, then what is left of it. */
function Columns({ street }: Props) {
    const [parts] = useState(() => ({
        sand: buildColumn(),
        heap: buildHeap(),
        shadow: new CircleGeometry(COLUMN.wide, 28),
    }));
    const all = useRef<(Group | null)[]>([]);
    useFrame(() => {
        const { columns } = street.run;
        all.current.forEach((own, i) => {
            if (!own) return;
            const at = columns[i];
            own.visible = !!at;
            if (!at) return;
            own.position.set(at.x, 0, at.z);
            const [shadow, sand, heap] = own.children;
            const { warns, falls, gone } = COLUMN;
            shadow.visible = at.t < falls;
            shadow.scale.setScalar(0.35 + 0.65 * Math.min(1, at.t / warns));
            sand.visible = at.t >= warns - 0.12 && at.t < falls + 0.2;
            sand.position.y =
                4.3 * Math.max(0, 1 - (at.t - warns + 0.12) / 0.12);
            heap.visible = at.t >= warns;
            heap.scale.setScalar(
                Math.max(0.05, 1 - Math.max(0, at.t - falls) / (gone - falls)),
            );
        });
    });
    const { bright } = street.materials;
    return COLUMNS.map((i) => (
        <group
            key={i}
            ref={(own) => {
                all.current[i] = own;
            }}
            visible={false}
        >
            <mesh
                geometry={parts.shadow}
                rotation-x={-Math.PI / 2}
                position-y={0.06}
                layers={1}
            >
                <meshBasicMaterial
                    color="#2a1233"
                    transparent
                    opacity={0.62}
                    depthWrite={false}
                />
            </mesh>
            <mesh geometry={parts.sand} material={bright} />
            <mesh geometry={parts.heap} material={bright} />
        </group>
    ));
}

/** What he lets fall for you, and the page that flies round. */
function Papers({ street }: Props) {
    const [shape] = useState(buildPaper);
    const root = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (!root.current) return;
        const { falls, phase, sheet, game } = street.run;
        const time = street.calm ? 0 : clock.elapsedTime;
        const flies = phase === 'catch';
        root.current.visible = falls !== undefined || flies;
        if (flies) {
            root.current.position.set(sheet.x, sheet.y, sheet.z);
            root.current.rotation.set(
                0.9,
                time * 2.4,
                Math.sin(time * 5) * 0.4,
            );
            return;
        }
        if (falls === undefined) return;
        const { x, z } = READS[game.step];
        const up = 1 - falls;
        root.current.position.set(
            x + Math.sin(up * 9) * 0.7 * up,
            0.1 + up * 4,
            z,
        );
        root.current.rotation.set(up * 0.8, 0.3, Math.sin(up * 9) * 0.6);
    });
    return (
        <mesh
            ref={root}
            geometry={shape}
            material={street.materials.cloth}
            visible={false}
        />
    );
}

/** The places you may choose between. */
function Rings({ street }: Props) {
    const [shape] = useState(buildRing);
    const all = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        const { spots } = street.run;
        const time = street.calm ? 0 : clock.elapsedTime;
        all.current.forEach((own, i) => {
            if (!own) return;
            const at = spots[i] && SPOTS[spots[i]];
            own.visible = !!at;
            if (!at) return;
            own.position.set(at.x, 0.72, at.z);
            own.scale.setScalar(1 + Math.sin(time * 4 + i) * 0.08);
        });
    });
    return [0, 1, 2].map((i) => (
        <mesh
            key={i}
            ref={(own) => {
                all.current[i] = own;
            }}
            geometry={shape}
            material={street.materials.glow}
            visible={false}
        />
    ));
}

/** Both hands, where they belong again. */
function Clock({ street }: Props) {
    const { face } = trainPictures(street);
    const [hour] = useState(() => buildHand(0.3, 0.05));
    const [minute] = useState(() => buildHand(0.45, 0.035));
    const short = useRef<Mesh>(null);
    const long = useRef<Mesh>(null);
    useFrame((_, dt) => {
        if (!short.current || !long.current) return;
        const { shows } = street.run;
        short.current.visible = long.current.visible = shows !== undefined;
        if (shows === undefined) return;
        const k = 1 - Math.exp(-6 * dt);
        const to = (shows / 60) * TURN;
        long.current.rotation.z += (-to - long.current.rotation.z) * k;
        short.current.rotation.z = -((5 + shows / 60) / 12) * TURN;
    });
    const { cloth } = street.materials;
    return (
        <group position={[CLOCK.x, CLOCK.y, CLOCK.z + 0.25]} scale={1.5}>
            <mesh geometry={face.shape} layers={1}>
                <meshBasicMaterial map={face.map} />
            </mesh>
            <mesh
                ref={short}
                geometry={hour}
                material={cloth}
                position-z={0.03}
            />
            <mesh
                ref={long}
                geometry={minute}
                material={cloth}
                position-z={0.06}
            />
        </group>
    );
}

/** The last lamp is on. */
function Lamp({ street }: Props) {
    const [shape] = useState(buildLampLight);
    const root = useRef<Mesh>(null);
    useFrame(() => {
        if (root.current) root.current.visible = street.run.isLit;
    });
    return (
        <mesh
            ref={root}
            geometry={shape}
            material={street.materials.glow}
            position={[SPOTS.whole.x, 0, -4.7]}
            visible={false}
        />
    );
}

const ARROWS = Array.from({ length: 30 }, (_, i) => i);
const STEP = 1.5;
/** The floor runs, and everybody sees which way. */
function Belt({ street }: Props) {
    const [shape] = useState(buildArrow);
    const root = useRef<Group>(null);
    const gone = useRef(0);
    useFrame((_, dt) => {
        if (!root.current) return;
        const { flow, you, phase } = street.run;
        const runs = phase === 'run' || phase === 'back' || phase === 'grab';
        root.current.visible = runs;
        if (!runs) return;
        gone.current = (gone.current + flow * dt) % STEP;
        const near = Math.round(you.x / STEP) * STEP;
        root.current.position.x = near + gone.current;
        for (const row of root.current.children) {
            // The tip goes first.
            row.scale.x = flow < 0 ? -1 : 1;
            const x = root.current.position.x + row.position.x;
            row.visible = x > BELT.x0 + 0.5 && x < BELT.x1 - 0.5;
        }
    });
    return (
        <group ref={root} visible={false}>
            {ARROWS.map((i) => (
                <mesh
                    key={i}
                    geometry={shape}
                    material={street.materials.cloth}
                    position={[
                        (Math.floor(i / 3) - 5) * STEP * 1,
                        0.01,
                        ((i % 3) - 1) * 2,
                    ]}
                />
            ))}
        </group>
    );
}

/** It is louder than the picture. */
function Sea({ street }: Props) {
    const [sea] = useState(buildSea);
    const [waves] = useState(() => [1, 2, 3, 4].map(buildWave));
    const all = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        const time = street.calm ? 1 : clock.elapsedTime;
        all.current.forEach((own, i) => {
            if (!own) return;
            const t = (time * 0.16 + i / 4) % 1;
            own.position.z = -15 + t * 10.2;
            own.position.x = SHORE.x + Math.sin(i * 2 + time * 0.3) * 0.6;
            own.scale.set(1, 1, 0.6 + Math.sin(t * Math.PI) * 1.6);
        });
    });
    const { cloth } = street.materials;
    return (
        <>
            <mesh geometry={sea} material={cloth} position={[SHORE.x, 0, 0]} />
            {waves.map((shape, i) => (
                <mesh
                    key={shape.id}
                    ref={(own) => {
                        all.current[i] = own;
                    }}
                    geometry={shape}
                    material={cloth}
                />
            ))}
        </>
    );
}

function Apple({ street }: Props) {
    const [shape] = useState(buildApple);
    const root = useRef<Mesh>(null);
    useFrame(() => {
        if (!root.current) return;
        const { rolled } = street.run;
        root.current.visible = rolled !== undefined;
        if (rolled === undefined) return;
        // It stops for nobody, but you still see it on the last card.
        const x = 12 - rolled * 15;
        root.current.position.set(SHORE.x + x, 1.72, -3.4);
        root.current.rotation.z = -x / 1.9 + 2;
    });
    return (
        <mesh
            ref={root}
            geometry={shape}
            material={street.materials.cloth}
            visible={false}
        />
    );
}

function Pebble({ street }: Props) {
    const [parts] = useState(buildPebble);
    const root = useRef<Group>(null);
    useFrame(() => {
        if (!root.current) return;
        const { isOnBeach } = street.run;
        if (isOnBeach) root.current.position.set(SHORE.x - 1.1, 0.02, 1.9);
        else root.current.position.set(BENCH.x + 0.75, 0.5, BENCH.z + 0.05);
        root.current.rotation.y = isOnBeach ? 0.5 : 0.2;
    });
    const { cloth } = street.materials;
    return (
        <group ref={root} scale={1.25}>
            <mesh geometry={parts.body} material={cloth} />
            <mesh geometry={parts.head} material={cloth} />
            {[
                [-0.1, 0.1],
                [0.1, 0.1],
                [-0.1, -0.1],
                [0.1, -0.1],
            ].map(([x, z]) => (
                <mesh
                    key={`${x} ${z}`}
                    geometry={parts.leg}
                    material={cloth}
                    position={[x, 0, z]}
                />
            ))}
        </group>
    );
}

/** The sky over the sea. */
function Horizon({ street }: Props) {
    const [parts] = useState(() => ({
        shape: new PlaneGeometry(90, 26),
        paint: new MeshBasicMaterial({ color: '#bfe6f5' }),
    }));
    const root = useRef<Mesh>(null);
    useEffect(() => () => parts.paint.dispose(), [parts]);
    useFrame(() => {
        if (root.current) root.current.visible = street.run.isOnBeach;
    });
    return (
        <mesh
            ref={root}
            geometry={parts.shape}
            material={parts.paint}
            position={[SHORE.x, 11, -31]}
            layers={1}
            visible={false}
        />
    );
}

export function Held({ street }: Props) {
    const [shape] = useState(buildPiece);
    return <mesh geometry={shape} material={street.materials.cloth} />;
}

export function Scene({ street }: Props) {
    return (
        <>
            <Giant street={street} />
            <Sand street={street} />
            <Carpets street={street} />
            <Columns street={street} />
            <Papers street={street} />
            <Rings street={street} />
            <Clock street={street} />
            <Lamp street={street} />
            <Belt street={street} />
            <Sea street={street} />
            <Horizon street={street} />
            <Apple street={street} />
            <Pebble street={street} />
            {WHO.map((who) => (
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
