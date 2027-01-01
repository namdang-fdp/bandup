/** What the power cut puts on the street. Colours only show in the light of the torch. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    Color,
    InstancedMesh,
    MeshBasicMaterial,
    MeshToonMaterial,
    Object3D,
    RingGeometry,
    type BufferGeometry,
    type Group,
    type Mesh,
    type PointLight,
} from 'three';
import { buildCat } from '@/features/town/engine/cat';
import { signFamily } from '@/features/town/fonts';
import { toZones } from '@/features/town/kit/assemble';
import { Person } from '../../components/neighbour';
import { Suspect } from '../../components/suspect';
import { booth } from '../../data/parts';
import { people } from '../../data/street';
import type { StreetState } from '../../engine/state';
import type { Spot } from '../../logic/spot';
import { booths, BUCKET, doors, placeOf, RADIO } from '../data/night';
import { WATER } from '../engine/night';
import {
    bucket,
    chair,
    radioBox,
    roses,
    shutter,
    umbrella,
    waterDrop,
    windowFrame,
} from '../engine/night-models';
import type { NamRun } from '../engine/run';

type Props = { street: StreetState<NamRun> };

const HIDDEN = new Color('#15122c');
const SHOWN = new Color('#ffffff');
/** Only its shape, a little lighter than the night. */
const SHAPE = new Color('#1d1a45');
const NONE = new Color('#000000');
/** Metres around her candle, and around the light of the radio. */
const CANDLE = 2;
/** Dark as the night until the torch is on it. */
function Found({
    street,
    at,
    shapes,
    turn = 0,
    scale = 1,
}: Props & {
    at: Spot;
    shapes: readonly BufferGeometry[];
    turn?: number;
    scale?: number;
}) {
    const [material] = useState(
        () =>
            new MeshToonMaterial({
                vertexColors: true,
                gradientMap: street.materials.ramp,
            }),
    );
    const group = useRef<Group>(null);
    useEffect(() => () => material.dispose(), [material]);
    useFrame((_, dt) => {
        const { night, walk } = street.run;
        if (group.current) group.current.visible = night.on;
        const candle =
            (night.open === 'hoa' && Math.abs(at.x - night.hoa.x) < CANDLE) ||
            (night.tu.up > 0.1 && Math.abs(at.x - RADIO.x) < CANDLE);
        const seen = !night.dark || candle || walk.lit(at);
        const k = Math.min(1, dt * 12);
        material.color.lerp(seen ? SHOWN : HIDDEN, k);
        material.emissive.lerp(seen ? NONE : SHAPE, k);
    });
    return (
        <group
            ref={group}
            position={[at.x, 0, at.z]}
            rotation-y={turn}
            scale={scale}
        >
            {shapes.map((shape) => (
                <mesh key={shape.id} geometry={shape} material={material} />
            ))}
        </group>
    );
}

/** Two eyes in the dark. They are there before you see whose they are. */
function Eyes({ street, at }: Props & { at: Spot }) {
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!group.current) return;
        const { night, walk } = street.run;
        const time = clock.elapsedTime + at.x;
        group.current.visible = night.on && night.dark && !walk.lit(at);
        group.current.scale.y = !street.calm && time % 3.7 < 0.14 ? 0.1 : 1;
    });
    return (
        <group ref={group} position={[at.x + 0.14, 0.42, at.z + 0.22]}>
            {[-1, 1].map((side) => (
                <mesh key={side} position={[side * 0.075, 0, 0]} layers={1}>
                    <circleGeometry args={[0.055, 12]} />
                    <meshBasicMaterial color="#ffe27a" />
                </mesh>
            ))}
        </group>
    );
}

function Things({ street }: Props) {
    const [shapes] = useState(() => {
        const { body, paws, tail, head, open } = buildCat();
        head.translate(0.24, 0.34, 0.05);
        open.translate(0.24, 0.34, 0.05);
        return {
            magenta: [umbrella('magenta')],
            blue: [umbrella('blue')],
            cat: [body, paws, tail, head, open],
            roses: [roses()],
            bucket: [bucket()],
            chair: [chair()],
            radio: [radioBox()],
        };
    });
    return (
        <>
            {doors.map(({ id, umbrella: own, cat, roses: pot }) => (
                <group key={id}>
                    {own && (
                        <Found
                            street={street}
                            at={own}
                            shapes={shapes[own.color]}
                        />
                    )}
                    {cat && (
                        <>
                            <Found
                                street={street}
                                at={cat}
                                shapes={shapes.cat}
                                turn={-1.1}
                            />
                            <Eyes street={street} at={cat} />
                        </>
                    )}
                    {pot && (
                        <Found street={street} at={pot} shapes={shapes.roses} />
                    )}
                </group>
            ))}
            {booths.map(
                ({ id, area, chair: broken }) =>
                    broken && (
                        <Found
                            key={id}
                            street={street}
                            at={{ x: area[1] + 0.4, z: -2 }}
                            shapes={shapes.chair}
                        />
                    ),
            )}
            <Found street={street} at={BUCKET} shapes={shapes.bucket} />
            <Radio street={street} shape={shapes.radio[0]} />
        </>
    );
}

function Radio({ street, shape }: Props & { shape: BufferGeometry }) {
    const mesh = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (!mesh.current) return;
        const { night } = street.run;
        mesh.current.visible = night.on;
        // It hums while the voice is clear.
        const loud = night.radio?.clear ?? 0;
        mesh.current.rotation.z =
            street.calm || !loud
                ? 0
                : Math.sin(clock.elapsedTime * 38) * 0.012 * loud;
    });
    return (
        <mesh
            ref={mesh}
            geometry={shape}
            material={street.materials.cloth}
            position={[RADIO.x, RADIO.y, RADIO.z]}
        />
    );
}

/** The two booths that nobody sits in. */
function Booths({ street }: Props) {
    const { materials } = street;
    const group = useRef<Group>(null);
    const [zones] = useState(() =>
        toZones(
            booths
                .filter(({ right }) => !right)
                .map(({ area }) => booth(...area)),
            signFamily,
        ),
    );
    useFrame(() => {
        if (group.current) group.current.visible = street.run.night.on;
    });
    return (
        <group ref={group}>
            {zones.map(({ inked, glow, ticks }) => (
                <group key={inked.id}>
                    <mesh geometry={inked} material={materials.toon} />
                    <mesh geometry={glow} material={materials.glow} />
                    <mesh
                        geometry={ticks}
                        material={materials.flat}
                        layers={1}
                    />
                </group>
            ))}
        </group>
    );
}

const DROPS = 34;
/** How far they lean out, and where their hips are on the way to the sill. */
const LEAN = { angle: 0.6, hip: 0.72, wall: -2.5 };
/** Who was asleep, the bucket, the water, and where it lands. */
function Water({ street }: Props) {
    const root = useRef<Group>(null);
    const who = useRef<Record<string, Group | null>>({});
    const body = useRef<Group>(null);
    const shutters = useRef<(Mesh | null)[]>([]);
    const pail = useRef<Group>(null);
    const ring = useRef<Mesh>(null);
    const drops = useRef<InstancedMesh>(null);
    const [shapes] = useState(() => ({
        pail: bucket(),
        frame: windowFrame(),
        shutter: shutter(),
        drop: waterDrop(),
        ring: new RingGeometry(WATER.wide - 0.13, WATER.wide, 40).rotateX(
            -Math.PI / 2,
        ),
        warn: new MeshBasicMaterial({
            color: '#9fd0ff',
            transparent: true,
            opacity: 0.8,
            depthWrite: false,
        }),
        water: new MeshBasicMaterial({ color: '#a9d4ff' }),
    }));
    useFrame(() => {
        const { night, you } = street.run;
        const { soak, wet } = night;
        const own = drops.current;
        if (
            !root.current ||
            !body.current ||
            !pail.current ||
            !ring.current ||
            !own
        )
            return;
        const at = new Object3D();
        let n = 0;
        const drop = (x: number, y: number, z: number, size: number) => {
            at.position.set(x, y, z);
            at.scale.set(size, size * 1.5, size);
            at.updateMatrix();
            own.setMatrixAt(n++, at.matrix);
        };
        root.current.visible = !!soak;
        ring.current.visible = !!soak && soak.since < WATER.lands;
        if (soak) {
            const { place, since } = soak;
            const up = Math.min(
                1,
                Math.max(0, since - WATER.up + 0.2) / 0.16,
                Math.max(0, WATER.over - since) / 0.2,
            );
            root.current.position.set(place.x, WATER.window, LEAN.wall);
            // Out of the wall, over the sill
            const out = (up - 1) * 1.1 - LEAN.hip;
            body.current.position.set(
                0,
                out * Math.cos(LEAN.angle),
                out * Math.sin(LEAN.angle),
            );
            shutters.current.forEach((each, i) => {
                if (each) each.rotation.y = (i ? 1 : -1) * up * 2.3;
            });
            for (const [name, group] of Object.entries(who.current))
                if (group) group.visible = name === place.wakes;
            const tip = Math.min(1, Math.max(0, since - WATER.tips) / 0.18);
            pail.current.rotation.x = tip * 2.1;
            pail.current.position.y = 0.05 + (1 - tip) * 0.25 - (1 - up) * 2;
            ring.current.position.set(place.x, 0.05, place.z);
            ring.current.scale.setScalar(
                street.calm ? 1 : 1 + Math.sin(since * 16) * 0.05,
            );
            const fall = since - WATER.tips - 0.1;
            if (fall > 0)
                for (let i = 0; i < DROPS; i++) {
                    const t = fall - (i % 7) * 0.035;
                    if (t < 0) continue;
                    const a = i * 2.4;
                    const wide = 0.12 + (i % 5) * 0.11;
                    const y = WATER.window - t * t * 16;
                    const land = Math.sqrt(WATER.window / 16);
                    if (y > 0)
                        drop(
                            place.x + Math.sin(a) * wide,
                            y,
                            -1.3 +
                                (place.z + 1.3) * Math.min(1, t / land) +
                                Math.cos(a) * wide,
                            1.7,
                        );
                    else if (t < land + 0.5) {
                        // Up again, and out
                        const s = t - land;
                        drop(
                            place.x + Math.sin(a) * (wide + s * 2.6),
                            Math.max(0.03, s * 3.4 - s * s * 9),
                            place.z + Math.cos(a) * (wide + s * 2.6),
                            1,
                        );
                    }
                }
        }
        // It drips from your ears.
        if (wet > 0)
            for (let i = 0; i < 7; i++) {
                const t = (wet * 1.5 + i * 0.37) % 1;
                drop(
                    you.x + Math.sin(i * 2.3) * 0.3,
                    you.y + you.air + 0.85 - t * 0.85,
                    you.z + Math.cos(i * 2.3) * 0.3,
                    0.42,
                );
            }
        own.count = n;
        own.instanceMatrix.needsUpdate = true;
    });
    return (
        <>
            <group ref={root}>
                <mesh
                    geometry={shapes.frame}
                    material={street.materials.cloth}
                />
                <mesh position={[0, 0.36, 0.05]} layers={1}>
                    <planeGeometry args={[0.9, 0.7]} />
                    <meshBasicMaterial color="#ffc46b" />
                </mesh>
                {[-1, 1].map((side, i) => (
                    <mesh
                        key={side}
                        ref={(mesh) => {
                            shutters.current[i] = mesh;
                        }}
                        geometry={shapes.shutter}
                        material={street.materials.cloth}
                        position={[side * 0.46, 0.02, 0.1]}
                        scale-x={-side}
                    />
                ))}
                <group ref={body} rotation-x={LEAN.angle}>
                    {(['auntie', 'uncle'] as const).map((name) => (
                        <group
                            key={name}
                            ref={(group) => {
                                who.current[name] = group;
                            }}
                        >
                            <Person street={street} who={name} />
                        </group>
                    ))}
                </group>
                <group ref={pail} position={[0.34, 0.3, 0.95]}>
                    <mesh
                        geometry={shapes.pail}
                        material={street.materials.cloth}
                    />
                </group>
            </group>
            <mesh
                ref={ring}
                geometry={shapes.ring}
                material={shapes.warn}
                layers={1}
            />
            <instancedMesh
                ref={drops}
                args={[shapes.drop, shapes.water, DROPS + 8]}
                layers={1}
                frustumCulled={false}
            />
        </>
    );
}

/** From the roof of the booth into the bucket. */
function Leak({ street }: Props) {
    const drop = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        if (!drop.current) return;
        drop.current.visible = street.run.night.on;
        const t = street.calm ? 0.6 : (clock.elapsedTime / 0.62) % 1;
        drop.current.position.y = 2.1 - t * t * 1.75;
    });
    return (
        <mesh ref={drop} position={[BUCKET.x, 2, BUCKET.z]} layers={1}>
            <sphereGeometry args={[0.05, 8, 6]} />
            <meshBasicMaterial color="#a9d4ff" />
        </mesh>
    );
}

/** One light for whoever is up: a candle, a lit window, or the light of the radio. */
function OpenDoor({ street }: Props) {
    const group = useRef<Group>(null);
    const light = useRef<PointLight>(null);
    const { night } = street.run;
    const { x } = placeOf('hoa');
    useFrame(({ clock }) => {
        if (!group.current || !light.current) return;
        const open = night.open === 'hoa';
        const { soak } = night;
        group.current.visible = open;
        const flicker = street.calm
            ? 0
            : Math.sin(clock.elapsedTime * 11) * 0.3 +
              Math.sin(clock.elapsedTime * 27) * 0.2;
        const booth = !open && night.dark && night.tu.up > 0.1;
        // Always there: another light would build all materials again.
        light.current.intensity = open
            ? 4.5 + flicker
            : soak && soak.since > WATER.up
              ? 4
              : booth
                ? 2.6
                : 0;
        if (soak)
            light.current.position.set(
                soak.place.x - 0.3,
                WATER.window + 1,
                -0.9,
            );
        else if (booth) light.current.position.set(RADIO.x + 0.2, 1.55, -0.95);
        else light.current.position.set(x, 1.7, -1.5);
    });
    return (
        <>
            <group ref={group} position={[x, 0, -2.44]}>
                <mesh position={[0, 1, 0]} layers={1}>
                    <planeGeometry args={[0.92, 1.9]} />
                    <meshBasicMaterial color="#ffb861" />
                </mesh>
                <mesh position={[0, 0.95, 0.01]} layers={1}>
                    <planeGeometry args={[0.6, 1.5]} />
                    <meshBasicMaterial color="#ffd48c" />
                </mesh>
            </group>
            <pointLight
                ref={light}
                color="#ffb45e"
                distance={5.5}
                decay={1.2}
                intensity={0}
            />
        </>
    );
}

export function Night({ street }: Props) {
    const { night } = street.run;
    useFrame(() => {
        // Until then she has nothing to say that needs a head.
        if (night.on)
            street.setHead('vendor', {
                x: people.vendor.x,
                y: 1.45,
                z: people.vendor.z,
                seen: true,
            });
    });
    return (
        <>
            <Things street={street} />
            <Booths street={street} />
            <Leak street={street} />
            <OpenDoor street={street} />
            <Water street={street} />
            <Suspect
                street={street}
                who="hoa"
                at={() => (night.open === 'hoa' ? night.hoa : undefined)}
                mood={() => night.hoa.mood}
            />
            <Suspect
                street={street}
                who="tu"
                at={() =>
                    night.on && night.tu.up > 0.06 ? night.tu : undefined
                }
                mood={() => night.tu.mood}
            />
        </>
    );
}
