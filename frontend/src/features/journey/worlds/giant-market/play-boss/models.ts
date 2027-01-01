/** Paper in all its shapes, ink, erasers, and what comes back from the factory. */
import {
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    SRGBColorSpace,
    TorusGeometry,
} from 'three';
import { ball, INK, make } from '../../../street/engine/models';

const PAPER = '#fffdf6';
const SHADE = '#e3d8ea';

/** Triangles, drawn from both sides. */
const fold = (...points: [number, number, number][]) => {
    const list: number[] = [];
    for (let i = 0; i < points.length; i += 3) {
        const [a, b, c] = points.slice(i, i + 3);
        list.push(...a, ...b, ...c, ...a, ...c, ...b);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute(
        'position',
        new BufferAttribute(new Float32Array(list), 3),
    );
    geometry.setIndex(list.slice(0, list.length / 3).map((_, i) => i));
    geometry.computeVertexNormals();
    geometry.setAttribute(
        'uv',
        new BufferAttribute(new Float32Array((list.length / 3) * 2), 2),
    );
    return geometry;
};

/** Flies towards +z. */
export const buildPlane = () =>
    make((b) => {
        b.add(
            fold(
                [0, 0, 0.75],
                [-0.48, 0.1, -0.5],
                [-0.06, 0.06, -0.5],
                [0, 0, 0.75],
                [0.06, 0.06, -0.5],
                [0.48, 0.1, -0.5],
            ),
            PAPER,
        );
        b.add(
            fold(
                [0, 0, 0.75],
                [-0.06, 0.06, -0.5],
                [0, -0.22, -0.5],
                [0, 0, 0.75],
                [0, -0.22, -0.5],
                [0.06, 0.06, -0.5],
            ),
            SHADE,
        );
    });
/** The body of the folded bird, and one wing of it. */
export const buildBird = () => ({
    body: make((b) => {
        b.add(
            fold(
                [0, -0.35, 0],
                [-0.2, 0.1, -0.1],
                [0, 0.15, 0.5],
                [0, -0.35, 0],
                [0, 0.15, 0.5],
                [0.2, 0.1, -0.1],
                [-0.2, 0.1, -0.1],
                [0.2, 0.1, -0.1],
                [0, 0.15, 0.5],
                // Its tail, and its neck
                [0, -0.25, -0.1],
                [-0.1, 0.1, -0.15],
                [0, 0.55, -1.1],
                [0, -0.25, -0.1],
                [0, 0.55, -1.1],
                [0.1, 0.1, -0.15],
            ),
            SHADE,
        );
        b.add(
            fold(
                [-0.1, 0, 0.3],
                [0.1, 0, 0.3],
                [0, 0.75, 0.95],
                [-0.06, 0.7, 0.85],
                [0.06, 0.7, 0.85],
                [0, 0.5, 1.35],
            ),
            PAPER,
        );
        for (const side of [-1, 1])
            b.add(ball(0.035, 8), INK, { pos: [side * 0.06, 0.68, 1] });
    }),
    wing: make((b) => {
        b.add(
            fold(
                [0, 0.1, 0.45],
                [0, 0.1, -0.35],
                [1.45, 0.35, -0.3],
                [0, 0.1, 0.45],
                [1.45, 0.35, -0.3],
                [0.8, 0.28, 0.35],
            ),
            PAPER,
        );
    }),
});
/** What you jump onto: a sheet with a coloured edge. */
export const buildSheetPad = (color: string) =>
    make((b) => {
        b.box(2, 0.05, 1.45, color, 0, 0, 0);
        b.box(1.8, 0.03, 1.25, PAPER, 0, 0.05, 0);
        // A corner that is folded over
        b.box(0.34, 0.04, 0.34, SHADE, 0.78, 0.07, 0.5, {
            rot: [0, 0.78, 0.1],
        });
    });
export const buildDrop = () =>
    make((b) => {
        b.add(ball(0.24, 14), '#3b2f5c', { scale: [1, 1.15, 1] });
        b.cyl(0, 0.17, 0.4, '#3b2f5c', 0, 0.12, 0);
        b.add(ball(0.05, 8), '#9a8ccf', { pos: [-0.1, 0.08, 0.19] });
    });
export const buildBlot = () =>
    make((b) => {
        const spot = (x: number, z: number, r: number, y: number) =>
            b.cyl(r, r, 0.012, '#3b2f5c', x, y, z, { sides: 20 });
        spot(0, 0, 0.72, 0.02);
        for (let i = 0; i < 7; i++) {
            const a = i * 0.9;
            const r = 0.62 + (i % 3) * 0.12;
            spot(
                Math.sin(a) * r,
                Math.cos(a) * r,
                0.14 + (i % 2) * 0.1,
                0.021 + i * 0.001,
            );
        }
        b.box(0.35, 0.006, 0.07, '#7767b5', -0.2, 0.034, -0.3, {
            rot: [0, 0.4, 0],
        });
    });
export const buildEraser = () =>
    make((b) => {
        b.box(0.17, 0.13, 0.2, '#f2a3c0', 0, 0, 0.06);
        b.box(0.18, 0.14, 0.17, '#4f8fc4', 0, 0, -0.1);
    });
/** A strip of the ground that is full of words: nothing comes down on it any more. It is 1 wide. */
export const buildWritten = (long: number) =>
    make((b) => {
        b.box(0.94, 0.012, long, PAPER, 0, 0.012, 0);
        for (let i = 0; i < 13; i++) {
            const z = -long / 2 + 0.7 + (i * (long - 1.2)) / 12;
            const wide = i % 4 === 3 ? 0.42 : 0.74;
            b.box(wide, 0.01, 0.09, '#b9a9cf', (wide - 0.76) / 2, 0.03, z);
        }
    });
/** What a word lies on. */
export const buildTile = (wide: number) =>
    make((b) => {
        b.box(wide + 0.14, 0.62, 0.1, '#e0559a', 0, 0, 0);
    });
export const buildEnvelope = () =>
    make((b) => {
        b.box(1.1, 0.06, 0.72, '#f7e3c6', 0, 0, 0);
        b.add(
            fold([-0.53, 0.07, -0.34], [0.53, 0.07, -0.34], [0, 0.08, 0.1]),
            '#e3bd7c',
        );
        b.add(ball(0.09, 12), '#dd4b48', {
            pos: [0, 0.085, 0.08],
            scale: [1, 0.4, 1],
        });
    });
/** Round and round the middle of the wand. */
export const buildString = () =>
    make((b) => {
        for (let i = 0; i < 4; i++)
            b.add(new TorusGeometry(0.042, 0.014, 6, 14), '#dd4b48', {
                pos: [0, 0.005 + i * 0.024, 0],
                rot: [Math.PI / 2, 0, 0],
            });
        for (const side of [-1, 1])
            b.add(new TorusGeometry(0.045, 0.012, 6, 14), '#dd4b48', {
                pos: [side * 0.05, 0.05, 0.05],
            });
    });

/** The letter as it stands on the page: all of it under the face. */
function writeOn(canvas: HTMLCanvasElement, lines: readonly string[]) {
    const pen = canvas.getContext('2d');
    if (!pen) return;
    const { width, height } = canvas;
    const family = getComputedStyle(document.body).fontFamily;
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = '#351d2d';
    pen.textBaseline = 'middle';
    lines.forEach((text, i) => {
        // As parts of the height, from the top
        const y = 0.645 + i * 0.05;
        let size = height * 0.041;
        pen.font = `800 ${size}px ${family}`;
        size *= Math.min(1, (width * 0.84) / pen.measureText(text).width);
        pen.font = `800 ${size}px ${family}`;
        pen.fillText(text, width * 0.09, height * y);
    });
}
export function paper() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = Math.round(1024 * 1.36);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return {
        map,
        write(lines: readonly string[]) {
            writeOn(canvas, lines);
            map.needsUpdate = true;
        },
    };
}
