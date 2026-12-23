'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { PCFShadowMap, type PerspectiveCamera } from 'three';
import type { Offer } from '../engine/player';
import { createTown, type TownState } from '../engine/town';
import type { WorldGeometry } from '../engine/world';
import { signFamily } from '../fonts';
import { useMood } from '../hooks/use-mood';
import { toZones } from '../kit/assemble';
import { alley, alleyMap } from '../maps/alley';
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

type Look = { materials: TownState['materials'] };

function Zone({ zone, materials }: Look & { zone: WorldGeometry }) {
    const { inked, glow, ticks, pools, signs } = zone;
    return (
        <>
            <mesh
                geometry={inked}
                material={materials.toon}
                castShadow
                receiveShadow
            />
            <mesh geometry={glow} material={materials.glow} />
            <mesh geometry={ticks} material={materials.flat} layers={1} />
            <mesh geometry={pools} material={materials.pool} layers={1} />
            {signs.map(({ geometry, map }) => (
                <mesh key={geometry.id} geometry={geometry} receiveShadow>
                    <meshToonMaterial map={map} gradientMap={materials.ramp} />
                </mesh>
            ))}
        </>
    );
}

function Alley({ materials }: Look) {
    const [zones] = useState(() => toZones(alleyMap, signFamily));
    return zones.map((zone) => (
        <Zone key={zone.inked.id} zone={zone} materials={materials} />
    ));
}

export function Scene() {
    const [town] = useState(() => createTown({ alley, cafe: alley }));
    const [mood, setMood] = useMood();
    const [muted, setMuted] = useState(false);
    const [offer, setOffer] = useState<Offer>();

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
                camera={{ fov: 42, near: 0.1, far: 90 }}
            >
                <Sky mood={mood} town={town} />
                <Alley materials={town.materials} />
                <Player town={town} onOffer={setOffer} />
                <Ink ink={town.ink} />
            </Canvas>
            <Hud
                mood={mood}
                onMood={setMood}
                muted={muted}
                onMute={() => setMuted(town.sound.toggleMute())}
                onEnter={town.controls.lock}
                offer={offer}
            />
        </>
    );
}
