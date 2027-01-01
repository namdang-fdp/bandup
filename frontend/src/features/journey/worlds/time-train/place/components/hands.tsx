/** What Bu holds up, and a white glove without anybody. */
import { useState } from 'react';
import type { Group } from 'three';
import { C } from '@/features/town/engine/palette';
import { ball, INK, make, WHITE } from '../../../../street/engine/models';
import type { StreetState } from '../../../../street/engine/state';

const buildCamera = () =>
    make((b) => {
        b.box(0.22, 0.15, 0.1, '#4a3f58', 0, -0.07, 0);
        b.cyl(0.055, 0.055, 0.08, C.paper, 0, -0.04, 0.08, {
            rot: [Math.PI / 2, 0, 0],
        });
        b.cyl(0.035, 0.035, 0.03, INK, 0, -0.01, 0.12, {
            rot: [Math.PI / 2, 0, 0],
        });
        b.box(0.09, 0.05, 0.05, C.sun, 0.05, 0.08, 0);
    });
export function Camera({ street }: { street: StreetState }) {
    const [shape] = useState(buildCamera);
    return <mesh geometry={shape} material={street.materials.cloth} />;
}
export const buildGlove = () =>
    make((b) => {
        b.cyl(0.085, 0.1, 0.62, '#2b2436', 0, -0.72, 0);
        b.cyl(0.1, 0.1, 0.09, WHITE, 0, -0.13, 0);
        b.add(ball(0.11, 14), WHITE, { pos: [0, 0.02, 0], scale: [1, 1, 0.6] });
        for (const [x, y, turn] of [
            [-0.085, 0.12, 0.35],
            [-0.03, 0.16, 0.1],
            [0.03, 0.16, -0.08],
            [0.085, 0.12, -0.3],
        ])
            b.cyl(0.027, 0.03, 0.13, WHITE, x, y - 0.05, 0.01, {
                rot: [0.5, 0, turn],
                sides: 8,
            });
        b.cyl(0.028, 0.032, 0.12, WHITE, 0.12, -0.05, 0.03, {
            rot: [0.3, 0, -1],
            sides: 8,
        });
    });
export function Glove({
    street,
    place,
}: {
    street: StreetState;
    place: (group: Group | null) => void;
}) {
    const [shape] = useState(buildGlove);
    return (
        <group ref={place} visible={false}>
            <mesh geometry={shape} material={street.materials.fur} />
        </group>
    );
}
