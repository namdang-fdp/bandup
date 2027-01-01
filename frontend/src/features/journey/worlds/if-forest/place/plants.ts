/** What grows in the forest. */
import { ConeGeometry, IcosahedronGeometry } from 'three';
import { newId } from '@/features/town/engine/batch';
import type { Placed } from '@/features/town/kit';
import { drawn } from '../../../street/data/parts';
import type { Spot } from '../../../street/logic/spot';

const PINE = ['#3c7a5e', '#336a56', '#4a8a64', '#2f6152'];
const LEAF = ['#5f9e6e', '#4b8a5f', '#78ad66'];
const STONE = ['#8f86a6', '#7b7396', '#a096b4'];
export const BARK = '#8a5a44';

const one = <T>(list: readonly T[], n: number) => list[n % list.length];

export const pine = ({ x, z }: Spot, h: number, seed = 1): Placed =>
    drawn(
        ({ inked, random }) => {
            const color = one(PINE, seed);
            const lean = random(-0.04, 0.04);
            inked.cyl(h * 0.03, h * 0.05, h * 0.4, BARK, 0, 0, 0, { sides: 7 });
            for (let i = 0; i < 4; i++) {
                const k = i / 4;
                inked.add(
                    new ConeGeometry(h * (0.27 - k * 0.19), h * 0.36, 9),
                    color,
                    {
                        pos: [lean * i, h * (0.34 + k * 0.62), 0],
                        rot: [lean, i * 1.3, lean],
                    },
                );
            }
        },
        [x, z],
        seed,
    );

/** A round tree with flowers of the vines that hang in it. */
export const leafy = ({ x, z }: Spot, h: number, seed = 1): Placed =>
    drawn(
        ({ inked, random }) => {
            inked.cyl(h * 0.05, h * 0.085, h * 0.55, BARK, 0, 0, 0, {
                sides: 8,
            });
            const id = newId();
            for (let i = 0; i < 5; i++) {
                const a = i * 1.26 + seed;
                const r = i ? h * 0.15 : 0;
                inked.blob(
                    h * random(0.17, 0.24),
                    one(LEAF, seed + (i % 2)),
                    Math.sin(a) * r,
                    h * (0.68 + (i ? random(-0.06, 0.06) : 0.14)),
                    Math.cos(a) * r,
                    { facets: 2, id: i % 2 ? id : undefined },
                );
            }
        },
        [x, z],
        seed,
    );

export const bush = (
    { x, z }: Spot,
    r: number,
    seed = 1,
    { flowers }: { flowers?: string } = {},
): Placed =>
    drawn(
        ({ inked, random }) => {
            const color = one(LEAF, seed);
            inked.blob(r, color, 0, r * 0.5, 0, { facets: 2 });
            inked.blob(r * 0.7, one(LEAF, seed + 1), r * 0.8, r * 0.3, 0.1, {
                facets: 2,
            });
            if (flowers)
                for (let i = 0; i < 6; i++) {
                    const a = random(0, 6.3);
                    const out = random(0.2, 0.75) * r;
                    inked.blob(
                        r * 0.2,
                        flowers,
                        Math.sin(a) * out,
                        r * 1.38 - out * 0.45,
                        Math.cos(a) * out + r * 0.15,
                        { facets: 1 },
                    );
                }
        },
        [x, z],
        seed,
    );

export const rock = ({ x, z }: Spot, r: number, seed = 1): Placed =>
    drawn(
        ({ inked, random }) => {
            for (const [dx, dz, k] of [
                [0, 0, 1],
                [r * 0.9, 0.1, 0.55],
            ])
                inked.add(
                    new IcosahedronGeometry(r * k, 0),
                    one(STONE, seed + Math.round(dx)),
                    {
                        pos: [dx, r * k * 0.45, dz],
                        rot: [random(0, 3), random(0, 3), 0],
                        scale: [1.1, 0.95, 1],
                    },
                );
        },
        [x, z],
        seed,
    );

export const fern = ({ x, z }: Spot, h: number, seed = 1): Placed =>
    drawn(
        ({ inked }) => {
            const id = newId();
            for (let i = 0; i < 7; i++) {
                const a = (i / 7) * Math.PI * 2 + seed;
                inked.add(new ConeGeometry(h * 0.13, h, 4), one(LEAF, seed), {
                    pos: [
                        Math.sin(a) * h * 0.3,
                        h * 0.34,
                        Math.cos(a) * h * 0.3,
                    ],
                    rot: [Math.cos(a) * 0.95, 0, -Math.sin(a) * 0.95],
                    scale: [1, 1, 0.5],
                    id: i % 2 ? id : undefined,
                });
            }
        },
        [x, z],
        seed,
    );
