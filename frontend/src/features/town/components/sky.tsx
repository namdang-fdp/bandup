import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    Color,
    MathUtils,
    Vector3,
    type AmbientLight,
    type DirectionalLight,
    type Group,
} from 'three';
import { Batch, createRandom, newId } from '../engine/batch';
import { C } from '../engine/palette';
import { INDOORS, MOODS, SHADOW, shadowCentre, type Mood } from '../engine/sky';
import type { TownState } from '../engine/town';
import type { Place } from '../engine/walk';

/** Seconds a change of sky takes to settle. */
const FADE = 3;
/** Metres to the sun: far enough to stand behind every house. */
const SUN = 30;

function starPositions() {
    const points = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
        // The golden angle spreads them without a pattern.
        const a = i * 2.39996;
        const height = 6 + ((i * 37) % 100) * 0.4;
        points.set([Math.cos(a) * 55, height, Math.sin(a) * 55], i * 3);
    }
    return points;
}

function buildClouds() {
    const random = createRandom(7);
    const puffs = [
        [-1.1, 0, 0.6],
        [-0.3, 0.3, 0.85],
        [0.6, 0.15, 0.7],
        [1.3, -0.05, 0.45],
    ];
    return [
        { x: -16, y: 15, z: -32, scale: 2.4 },
        { x: 15, y: 18, z: -34, scale: 2.8 },
        { x: -34, y: 14, z: 8, scale: 2.2 },
        { x: 24, y: 17, z: 26, scale: 2.4 },
    ].map((cloud) => {
        const batch = new Batch(random);
        const id = newId();
        for (const [x, y, r] of puffs)
            batch.blob(r, C.paper, x, y, 0, { id, scale: [1.2, 0.8, 0.7] });
        return { ...cloud, geometry: batch.build() };
    });
}

function Clouds({ materials }: { materials: TownState['materials'] }) {
    const group = useRef<Group>(null);
    const [clouds] = useState(buildClouds);
    const [still] = useState(
        () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    useFrame(({ clock }) => {
        if (still) return;
        group.current?.children.forEach((cloud, i) => {
            const drift = Math.sin(clock.elapsedTime * 0.06 + i * 2) * 1.6;
            cloud.position.x = clouds[i].x + drift;
        });
    });
    return (
        <group ref={group}>
            {clouds.map(({ geometry, x, y, z, scale }) => (
                <mesh
                    key={geometry.id}
                    geometry={geometry}
                    material={materials.toon}
                    position={[x, y, z]}
                    scale={scale}
                />
            ))}
        </group>
    );
}

/** Comes after the player, so the light changes in the same frame as the place. */
export function Sky({ mood, town }: { mood: Mood; town: TownState }) {
    const background = useRef<Color>(null);
    const ambient = useRef<AmbientLight>(null);
    const sun = useRef<DirectionalLight>(null);
    const [stars] = useState(starPositions);
    const above = useRef<Group>(null);
    /** Towards the sun. */
    const aim = useRef(new Vector3());
    const left = useRef(FADE);
    const here = useRef<Place>(undefined);

    useEffect(() => {
        left.current = FADE;
    }, [mood]);

    useFrame(({ gl }, dt) => {
        const { place } = town;
        const arrived = here.current !== place;
        if (!ambient.current || !sun.current) return;
        if (left.current <= 0 && !arrived) return;
        here.current = place;
        left.current -= dt;
        const to = MOODS[mood];
        // Where you arrive, the light is simply there. The last step lands exactly.
        const k = arrived || left.current <= 0 ? 1 : 1 - Math.exp(-3 * dt);
        const shade = new Color(to.ambient);
        if (place.room) shade.lerp(new Color(INDOORS.shade), INDOORS.mix);
        const power = place.room ? INDOORS.power : to.ambientPower;

        background.current?.lerp(new Color(to.sky), k);
        ambient.current.color.lerp(shade, k);
        ambient.current.intensity = MathUtils.lerp(
            ambient.current.intensity,
            power * Math.PI,
            k,
        );
        sun.current.color.lerp(new Color(to.sun), k);
        sun.current.intensity = MathUtils.lerp(
            sun.current.intensity,
            to.sunPower * Math.PI,
            k,
        );
        aim.current.lerp(new Vector3(...to.sunAt), k);
        town.materials.follow(to, k);
        gl.shadowMap.needsUpdate = true;
    });

    useFrame(({ gl }) => {
        if (!above.current || !sun.current) return;
        const { x, z } = town.player;
        // Nobody ever gets closer to the stars.
        above.current.position.set(x, 0, z);

        const { position, target } = sun.current;
        const { room } = town.place;
        const [cx, cz] = room
            ? [(room.x0 + room.x1) / 2, (room.z0 + room.z1) / 2]
            : shadowCentre(x, z);
        if (target.position.x !== cx || target.position.z !== cz)
            gl.shadowMap.needsUpdate = true;
        target.position.set(cx, 0, cz);
        // The target is not in the scene, so nobody else does this.
        target.updateMatrixWorld();
        position.copy(aim.current).setLength(SUN).add(target.position);
    });

    return (
        <>
            <color ref={background} attach="background" args={[C.paper]} />
            <ambientLight ref={ambient} />
            <directionalLight
                ref={sun}
                castShadow
                shadow-mapSize={[4096, 4096]}
                shadow-bias={-0.0001}
                shadow-normalBias={0.03}
                shadow-camera-left={-SHADOW}
                shadow-camera-right={SHADOW}
                shadow-camera-top={SHADOW}
                shadow-camera-bottom={-SHADOW}
                shadow-camera-far={70}
            />
            <group ref={above}>
                <points material={town.materials.star} layers={1}>
                    <bufferGeometry>
                        <bufferAttribute
                            attach="attributes-position"
                            args={[stars, 3]}
                        />
                    </bufferGeometry>
                </points>
                <Clouds materials={town.materials} />
            </group>
        </>
    );
}
