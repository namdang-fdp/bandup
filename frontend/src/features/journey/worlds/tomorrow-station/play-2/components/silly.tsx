/** What the paper plays on the stage when a wrong word joins two halves. */
import { useState } from 'react';
import type { StreetState } from '../../../../street/engine/state';
import { INK, make, WHITE } from '../../../../street/engine/models';
import { C } from '@/features/town/kit/draw';
import { Thing, type Place } from '../../place/bits';
import { buildNote, buildPaperKid } from '../../place/models';
import { IN } from '../../place/station';
import type { BulbId } from '../data/talk';
import type { StationRun } from '../engine/run';

const { stage } = IN;
const MANY = Array.from({ length: 14 }, (_, i) => i);

export function Silly({ street }: { street: StreetState<StationRun> }) {
    const { run, materials } = street;
    const [parts] = useState(() => ({
        kid: buildPaperKid(),
        pink: buildPaperKid({ color: '#ffe3ea' }),
        swimmer: buildPaperKid({ wool: C.red }),
        note: buildNote(),
        house: make((b) => {
            b.box(1.9, 0.9, 1.1, WHITE, 0, 0, 0);
            b.box(0.36, 0.6, 0.02, C.pink, 0, 0, 0.56);
            for (const x of [-0.6, 0.6])
                b.box(0.34, 0.3, 0.02, '#9fd0e6', x, 0.35, 0.56);
            for (let i = 0; i < 5; i++)
                b.box(
                    0.08,
                    0.3,
                    0.1,
                    [C.red, C.teal, C.sun][i % 3],
                    -0.2 + i * 0.1,
                    0.9,
                    0,
                );
        }),
        roof: make((b) => {
            for (const side of [-1, 1])
                b.box(1.25, 0.05, 1.35, '#f0c6d2', side * 0.5, 0.2, 0, {
                    rot: [0, 0, side * -0.5],
                });
        }),
        chair: make((b) => {
            b.box(0.5, 0.06, 0.5, C.red, 0, 0.4, 0);
            b.box(0.5, 0.6, 0.06, C.red, 0, 0.45, -0.22);
            for (const x of [-0.2, 0.2])
                for (const z of [-0.2, 0.2])
                    b.box(0.05, 0.4, 0.05, INK, x, 0, z);
        }),
        bed: make((b) => {
            b.box(0.9, 0.3, 1.7, '#d9c8ee', 0, 0, 0);
            b.box(0.8, 0.14, 0.4, WHITE, 0, 0.3, -0.6);
            b.box(0.92, 0.2, 1, C.sun, 0, 0.26, 0.3);
        }),
        sleeper: make((b) => {
            b.cyl(0.19, 0.19, 0.05, '#fffaf0', 0, 0, 0, { sides: 18 });
            b.cyl(0.2, 0.2, 0.03, '#3a2230', 0, -0.02, -0.05, { sides: 18 });
            for (const x of [-0.07, 0.07])
                b.box(0.06, 0.012, 0.014, INK, x, 0.055, 0);
            b.cyl(0.035, 0.035, 0.014, '#7f1d3c', 0, 0.05, 0.09, { sides: 10 });
        }),
        bus: make((b) => {
            b.box(1.9, 0.75, 0.5, '#fff0c4', 0, 0.18, 0);
            for (let i = 0; i < 4; i++)
                b.box(
                    0.32,
                    0.28,
                    0.02,
                    '#9fd0e6',
                    -0.66 + i * 0.42,
                    0.52,
                    0.26,
                );
            for (const x of [-0.6, 0.6])
                b.cyl(0.18, 0.18, 0.56, INK, x, -0.1, 0, {
                    rot: [Math.PI / 2, 0, 0],
                });
            b.cyl(0.07, 0.07, 0.04, C.sun, 0.96, 0.3, 0.1, {
                rot: [0, 0, Math.PI / 2],
            });
        }),
        water: make((b) => {
            b.cyl(1.9, 1.9, 0.05, '#9fd0e6', 0, 0.08, 0, { sides: 26 });
        }),
    }));
    /** Only while this one plays, on a stage that is its own middle. */
    const on =
        (id: BulbId, place: (time: number) => Place) =>
        (): Place | undefined => {
            if (run.silly?.id !== id) return;
            const own = place(street.calm ? 1 : run.silly.time);
            return { ...own, x: stage.x + own.x, z: stage.z + own.z };
        };
    // Lit a little, so you see it in the dark
    const { fur: cloth } = materials;
    return (
        <>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <Thing
                    key={`run${i}`}
                    of={i % 2 ? parts.kid : parts.pink}
                    material={cloth}
                    at={on('so', (time) => {
                        const a = time * 2.6 + (i * Math.PI * 2) / 7;
                        return {
                            x: Math.sin(a) * 1.9,
                            y: 0.1 + Math.abs(Math.sin(time * 9 + i)) * 0.14,
                            z: Math.cos(a) * 1.5,
                            turn: a + Math.PI / 2,
                            size: 1.3,
                        };
                    })}
                />
            ))}
            <Thing
                of={parts.house}
                material={cloth}
                at={on('because', () => ({ x: 0, y: 0.1, z: 0, size: 1.3 }))}
            />
            <Thing
                of={parts.roof}
                material={cloth}
                at={on('because', (time) => ({
                    x: Math.sin(time * 3) * 0.1,
                    y: 1.25 + Math.abs(Math.sin(time * 2.6)) * 0.95,
                    z: 0,
                    roll: Math.sin(time * 5.2) * 0.14,
                    size: 1.3,
                }))}
            />
            <Thing
                of={parts.water}
                material={cloth}
                at={on('although', () => ({ x: 0, z: 0 }))}
            />
            {[0, 1, 2].map((i) => (
                <Thing
                    key={`swim${i}`}
                    of={parts.swimmer}
                    material={cloth}
                    at={on('although', (time) => ({
                        x: -1.3 + ((time * 0.7 + i * 0.4) % 2.8),
                        y: 0.02 + Math.abs(Math.sin(time * 5 + i)) * 0.3,
                        z: (i - 1) * 0.95,
                        roll: Math.sin(time * 8 + i * 2) * 0.25,
                        size: 1.45,
                    }))}
                />
            ))}
            <Thing
                of={parts.chair}
                material={cloth}
                at={on('however', () => ({ x: 0, y: 0.1, z: 0, size: 1.2 }))}
            />
            {MANY.map((i) => (
                <Thing
                    key={`push${i}`}
                    of={i % 3 ? parts.kid : parts.pink}
                    material={cloth}
                    at={on('however', (time) => {
                        const a = (i * Math.PI * 2) / 14;
                        const r =
                            0.75 +
                            (i % 2) * 0.5 +
                            Math.abs(Math.sin(time * 4 + i)) * 0.4;
                        return {
                            x: Math.sin(a) * r * 1.2,
                            y: 0.1 + Math.abs(Math.sin(time * 7 + i * 2)) * 0.2,
                            z: Math.cos(a) * r,
                            turn: a + Math.PI,
                            tilt: 0.2,
                            size: 1.15,
                        };
                    })}
                />
            ))}
            <Thing
                of={parts.bed}
                material={cloth}
                at={on('order', () => ({ x: 0, y: 0.1, z: 0, size: 1.4 }))}
            />
            <Thing
                of={parts.sleeper}
                material={cloth}
                at={on('order', (time) => ({
                    x: 0,
                    y: 0.75 + Math.sin(time * 3) * 0.04,
                    z: -0.8,
                    tilt: 0.45,
                    size: 1.7 + Math.sin(time * 12) * 0.04,
                }))}
            />
            {[0, 1, 2].map((i) => (
                <Thing
                    key={`note${i}`}
                    of={parts.note}
                    material={cloth}
                    at={on('order', (time) => {
                        const up = (time * 0.6 + i / 3) % 1;
                        return {
                            x: 0.4 + up * 0.7 + i * 0.1,
                            y: 1.1 + up * 1.3,
                            z: -0.6,
                            roll: Math.sin(time * 4 + i) * 0.4,
                            size: 1.4,
                        };
                    })}
                />
            ))}
            <Thing
                of={parts.bus}
                material={cloth}
                at={on('despite', (time) => ({
                    x: 1.5 - time * 0.85,
                    y: 0.22 + Math.abs(Math.sin(time * 10)) * 0.05,
                    z: 0,
                    size: 1.35,
                }))}
            />
        </>
    );
}
