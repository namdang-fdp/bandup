'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { PCFShadowMap, type PerspectiveCamera } from 'three';
import { createTown, type TownState } from '../engine/town';
import { signFamily } from '../fonts';
import { useMood } from '../hooks/use-mood';
import { buildYard, yardPlace } from '../maps/yard';
import { Hud } from './hud';
import { Player } from './player';
import { Sky } from './sky';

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
    const [town] = useState(() => createTown(yardPlace));
    const [mood, setMood] = useMood();
    const [muted, setMuted] = useState(false);

    useEffect(() => {
        const { start } = town.sound;
        window.addEventListener('keydown', start);
        window.addEventListener('pointerdown', start);
        return () => {
            window.removeEventListener('keydown', start);
            window.removeEventListener('pointerdown', start);
            town.dispose();
        };
    }, [town]);
    useEffect(() => town.sound.setNight(mood === 'night'), [town, mood]);

    return (
        <>
            <Canvas
                flat
                // The sky asks for new shadows when the sun moves.
                shadows={{ type: PCFShadowMap, autoUpdate: false }}
                dpr={[1.25, 1.5]}
                gl={{ antialias: false }}
                camera={{ fov: 42, near: 0.2, far: 90 }}
            >
                <Sky mood={mood} town={town} />
                <Yard materials={town.materials} />
                <Player town={town} place={yardPlace} />
                <Ink ink={town.ink} />
            </Canvas>
            <Hud
                mood={mood}
                onMood={setMood}
                muted={muted}
                onMute={() => setMuted(town.sound.toggleMute())}
                onEnter={town.controls.lock}
            />
        </>
    );
}
