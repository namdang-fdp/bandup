import * as Fiber from '@react-three/fiber';
import type { ReactNode } from 'react';
import * as THREE from 'three';

/** Runs a scene frame by frame, with everything but the drawing. */
export async function stage(children: ReactNode) {
    Fiber.extend(THREE as unknown as Parameters<typeof Fiber.extend>[0]);
    const canvas = document.createElement('canvas');
    const gl = {
        domElement: canvas,
        render: () => {},
        setSize: () => {},
        setPixelRatio: () => {},
        shadowMap: { needsUpdate: false },
    };
    const root = Fiber.createRoot(canvas);
    await root.configure({
        gl: gl as unknown as THREE.WebGLRenderer,
        frameloop: 'never',
        size: { width: 16, height: 9, top: 0, left: 0 },
    });
    let store!: ReturnType<typeof root.render>;
    await Fiber.act(async () => {
        store = root.render(children);
    });
    let now = 0;
    return {
        ...store.getState(),
        gl,
        frame(seconds = 1 / 60) {
            now += seconds;
            store.getState().advance(now, false);
        },
        close: () => Fiber.act(async () => root.unmount()),
    };
}
