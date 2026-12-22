'use client';

import { Canvas } from '@react-three/fiber';

export function Scene() {
    return (
        <Canvas>
            <color attach="background" args={['#f9d3de']} />
        </Canvas>
    );
}
