import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { Vector3, type PerspectiveCamera } from 'three';
import type { StreetState } from '../engine/state';
import { Bu } from './bu';

const STILL = { x: 0, z: 0, run: false, jump: false, use: false };

/** Moves everything on, then the camera. The rest looks at where they are now. */
export function Actors({ street }: { street: StreetState }) {
    const canvas = useThree(({ gl }) => gl.domElement);
    const { run, controls } = street;
    useEffect(() => controls.connect(canvas), [controls, canvas]);
    useFrame(({ camera, size }, dt) => {
        const input = controls.read();
        if (!street.paused)
            run.step(
                street.scene === 'play'
                    ? { ...input, hold: controls.holds('KeyE') }
                    : STILL,
                // The moment he finds you
                dt * (run.slow && !street.calm ? 0.35 : 1),
            );
        const there = street.camera.follow(
            camera as PerspectiveCamera,
            run,
            controls.look.zoom,
            street.scene,
            dt,
        );
        if (there) street.play();
        camera.updateMatrixWorld();
        const at = new Vector3();
        street.setProject(({ x, y, z }) => {
            at.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
            const deep = -at.z;
            if (deep <= 0) return;
            at.applyMatrix4(camera.projectionMatrix);
            return {
                metre:
                    (camera.projectionMatrix.elements[5] * size.height) /
                    2 /
                    deep,
                x: ((at.x + 1) / 2) * size.width,
                y: ((1 - at.y) / 2) * size.height,
            };
        });
    });
    return <Bu street={street} />;
}
