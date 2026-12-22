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
import { MOODS, type Mood } from '../engine/sky';
import type { TownState } from '../engine/town';

/** Seconds a change of sky takes to settle. */
const FADE = 3;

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
        { x: -7, y: 8.5, z: -11, scale: 1.2 },
        { x: 6.5, y: 10, z: -12, scale: 1.4 },
        { x: -13, y: 6.5, z: 4, scale: 1 },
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

export function Sky({ mood, town }: { mood: Mood; town: TownState }) {
    const background = useRef<Color>(null);
    const ambient = useRef<AmbientLight>(null);
    const sun = useRef<DirectionalLight>(null);
    const [stars] = useState(starPositions);
    const left = useRef(FADE);
    const opening = useRef(true);

    useEffect(() => {
        left.current = FADE;
    }, [mood]);

    useFrame(({ gl }, dt) => {
        if (left.current <= 0 || !ambient.current || !sun.current) return;
        left.current -= dt;
        const to = MOODS[mood];
        // The first sky is simply there. The last step lands exactly.
        const k =
            opening.current || left.current <= 0 ? 1 : 1 - Math.exp(-3 * dt);
        opening.current = false;

        background.current?.lerp(new Color(to.sky), k);
        ambient.current.color.lerp(new Color(to.ambient), k);
        ambient.current.intensity = MathUtils.lerp(
            ambient.current.intensity,
            to.ambientPower * Math.PI,
            k,
        );
        sun.current.color.lerp(new Color(to.sun), k);
        sun.current.intensity = MathUtils.lerp(
            sun.current.intensity,
            to.sunPower * Math.PI,
            k,
        );
        sun.current.position.lerp(new Vector3(...to.sunAt), k);
        town.materials.follow(to, k);
        // Only the sun moves shadows, so nothing else redraws them.
        gl.shadowMap.needsUpdate = true;
    });

    return (
        <>
            <color ref={background} attach="background" args={[C.paper]} />
            <ambientLight ref={ambient} />
            <directionalLight
                ref={sun}
                castShadow
                shadow-mapSize={[4096, 4096]}
                shadow-bias={-0.0004}
                shadow-normalBias={0.03}
                shadow-camera-left={-13}
                shadow-camera-right={13}
                shadow-camera-top={13}
                shadow-camera-bottom={-13}
                shadow-camera-far={45}
            />
            <points material={town.materials.star} layers={1}>
                <bufferGeometry>
                    <bufferAttribute
                        attach="attributes-position"
                        args={[stars, 3]}
                    />
                </bufferGeometry>
            </points>
            <Clouds materials={town.materials} />
        </>
    );
}
