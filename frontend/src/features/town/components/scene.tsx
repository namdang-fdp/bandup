'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { PCFShadowMap, type PerspectiveCamera } from 'three';
import { createTown, type TownState } from '../engine/town';
import { signFamily } from '../fonts';
import { buildYard } from '../maps/yard';

function Ink({ ink }: { ink: TownState['ink'] }) {
    // A priority above zero hands the drawing over to us.
    useFrame(
        ({ gl, scene, camera }) =>
            ink.render(gl, scene, camera as PerspectiveCamera),
        1,
    );
    return null;
}

function Yard({ materials }: { materials: TownState['materials'] }) {
    const [yard] = useState(() => buildYard(signFamily));
    return (
        <>
            <mesh
                geometry={yard.inked}
                material={materials.toon}
                castShadow
                receiveShadow
            />
            <mesh geometry={yard.glow} material={materials.glow} />
            <mesh geometry={yard.ticks} material={materials.flat} layers={1} />
            {yard.signs.map(({ geometry, map }) => (
                <mesh key={geometry.id} geometry={geometry} receiveShadow>
                    <meshToonMaterial map={map} gradientMap={materials.ramp} />
                </mesh>
            ))}
        </>
    );
}

export function Scene() {
    const [town] = useState(createTown);
    useEffect(() => () => town.dispose(), [town]);
    return (
        <Canvas
            flat
            shadows={{ type: PCFShadowMap }}
            dpr={[1.25, 1.5]}
            gl={{ antialias: false }}
            camera={{ fov: 42, near: 0.2, far: 90, position: [0.7, 2.6, 10] }}
        >
            <color attach="background" args={['#a6dbe6']} />
            <ambientLight color="#bcd0f2" intensity={2.07} />
            <directionalLight
                color="#fff3cf"
                intensity={2.07}
                position={[4, 19, 7]}
                castShadow
            />
            <Yard materials={town.materials} />
            <Ink ink={town.ink} />
        </Canvas>
    );
}
