import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef, useState } from 'react';
import { Object3D, type DirectionalLight, type SpotLight } from 'three';
import type { MoodLight } from '@/features/town/engine/sky';
import type { StreetState } from '../engine/state';
import { TORCH } from '../engine/walker';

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
    const { materials, map } = street;
    const { walk } = street.run;
    const now = () => street.run.sky?.mood ?? map.mood ?? RAINY;
    const [mood, setMood] = useState(now);

    useLayoutEffect(() => {
        materials.follow(mood, 1);
        // The light comes from somewhere else: new shadows.
        if (moon.current) moon.current.target.position.y = 0;
    }, [materials, mood]);
    useFrame(({ gl }) => {
        if (!moon.current || !torch.current) return;
        if (now() !== mood) setMood(now());
        const { you } = walk;
        // In steps, so shadows are drawn again only now and then.
        const x = Math.round(you.x / 6) * 6;
        const { position, target } = moon.current;
        if (target.position.x !== x || !target.position.y) {
            const [sx, sy, sz] = mood.sunAt;
            target.position.set(x, 0.001, map.middle);
            target.updateMatrixWorld();
            position.set(x + sx * 1.6, sy * 1.6, sz * 1.6 + map.middle);
            gl.shadowMap.needsUpdate = true;
        }
        const [sin, cos] = [Math.sin(you.face), Math.cos(you.face)];
        torch.current.visible = walk.torch;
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
            <color attach="background" args={[mood.sky]} />
            <ambientLight
                color={mood.ambient}
                intensity={mood.ambientPower * Math.PI}
            />
            <directionalLight
                ref={moon}
                color={mood.sun}
                intensity={mood.sunPower * Math.PI}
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
