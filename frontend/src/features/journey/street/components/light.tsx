import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef, useState } from 'react';
import { Object3D, type DirectionalLight, type SpotLight } from 'three';
import type { MoodLight } from '@/features/town/engine/sky';
import { TORCH } from '../play-2/engine/run';
import type { StreetState } from '../engine/state';

/** Half past eight, and it rains. */
export const RAINY: MoodLight = {
    sky: '#2b2350',
    ambient: '#a493e0',
    ambientPower: 0.6,
    sun: '#a8b4ff',
    sunPower: 0.3,
    sunAt: [10, 16, 12],
    lamp: 1,
    stars: 0,
    paint: '#a9a6dc',
};
const REACH = 24;

export function Light({ street }: { street: StreetState }) {
    const moon = useRef<DirectionalLight>(null);
    const torch = useRef<SpotLight>(null);
    const [aim] = useState(() => new Object3D());
    const { materials, run } = street;

    useLayoutEffect(() => materials.follow(RAINY, 1), [materials]);
    useFrame(({ gl }) => {
        if (!moon.current || !torch.current) return;
        const { you } = run;
        // In steps, so shadows are drawn again only now and then.
        const x = Math.round(you.x / 6) * 6;
        const { position, target } = moon.current;
        if (target.position.x !== x || !target.position.y) {
            const [sx, sy, sz] = RAINY.sunAt;
            target.position.set(x, 0.001, -8);
            target.updateMatrixWorld();
            position.set(x + sx * 1.6, sy * 1.6, sz * 1.6 - 8);
            gl.shadowMap.needsUpdate = true;
        }
        const [sin, cos] = [Math.sin(you.face), Math.cos(you.face)];
        torch.current.visible = run.torch;
        torch.current.position.set(
            you.x + sin * 0.25,
            you.y + you.air + 0.75,
            you.z + cos * 0.25,
        );
        aim.position.set(
            you.x + sin * TORCH.far * 0.55,
            0,
            you.z + cos * TORCH.far * 0.55,
        );
        aim.updateMatrixWorld();
    });
    return (
        <>
            <color attach="background" args={[RAINY.sky]} />
            <ambientLight
                color={RAINY.ambient}
                intensity={RAINY.ambientPower * Math.PI}
            />
            <directionalLight
                ref={moon}
                color={RAINY.sun}
                intensity={RAINY.sunPower * Math.PI}
                castShadow
                shadow-mapSize={[2048, 2048]}
                shadow-bias={-0.0001}
                shadow-normalBias={0.03}
                shadow-camera-left={-REACH}
                shadow-camera-right={REACH}
                shadow-camera-top={REACH}
                shadow-camera-bottom={-REACH}
                shadow-camera-far={70}
            />
            {/* Warm in the shop, and at the stall */}
            <pointLight
                position={[22.6, 2.7, -7.2]}
                color="#ffc27a"
                intensity={8.5}
                distance={7}
                decay={1.2}
            />
            <pointLight
                position={[28, 2, -1.4]}
                color="#ffae66"
                intensity={6}
                distance={6}
                decay={1.2}
            />
            <spotLight
                ref={torch}
                target={aim}
                color="#ffe7a6"
                intensity={2.2}
                decay={0}
                distance={0}
                angle={0.52}
                penumbra={0}
            />
        </>
    );
}
