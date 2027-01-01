import { useState } from 'react';
import type { Batch } from '@/features/town/engine/batch';
import type { Box } from '@/features/town/engine/walk';
import { make } from '../engine/models';
import type { StreetState } from '../engine/state';

/** A row of wooden crates, as long as the box is. */
export function drawCrates([x0, x1, z0, z1, h]: Box, b: Batch) {
    const n = Math.max(1, Math.round((z1 - z0) / 0.6));
    for (let i = 0; i < n; i++)
        b.box(
            x1 - x0,
            h,
            (z1 - z0) / n - 0.04,
            i % 2 ? '#d9a066' : '#c98d55',
            (x0 + x1) / 2,
            0,
            z0 + ((i + 0.5) * (z1 - z0)) / n,
        );
}

/** What is in your way: crates to jump over, and wet sheets to push through. */
export function Obstacles({ street }: { street: StreetState }) {
    const { crates, sheets } = street.map;
    const [rest] = useState(() =>
        make((b) => crates.forEach((each) => drawCrates(each, b))),
    );
    const [wash] = useState(() =>
        make((b) => {
            for (const [x0, x1, z0, z1] of sheets) {
                const across = x1 - x0 > z1 - z0;
                b.box(
                    across ? x1 - x0 + 1 : 0.03,
                    0.03,
                    across ? 0.03 : z1 - z0 + 1.2,
                    '#351d2d',
                    (x0 + x1) / 2,
                    1.55,
                    (z0 + z1) / 2,
                );
                b.box(
                    Math.max(0.05, x1 - x0 - 0.35),
                    1.1,
                    Math.max(0.05, z1 - z0 - 0.35),
                    '#fff4e6',
                    (x0 + x1) / 2,
                    0.45,
                    (z0 + z1) / 2,
                );
            }
        }),
    );
    const { toon } = street.materials;
    return (
        <>
            <mesh geometry={rest} material={toon} />
            <mesh geometry={wash} material={toon} />
        </>
    );
}
