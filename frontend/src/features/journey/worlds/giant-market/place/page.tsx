/** The Blank Page: one sheet of the complaint book, as high as a house. Its face is its folds. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { PlaneGeometry, TorusGeometry, type Group } from 'three';
import type { Point } from '../../../street/chapter';
import { ball, INK, make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';

/** What its folds look like. */
export type Look = 'sad' | 'cross' | 'glad';
/** As wide as 1, and that high. The middle of its foot is at 0. */
export const PAGE_H = 1.36;
const PAPER = '#fffdf6';
const FOLD = '#cfc4d8';

export const buildSheet = () =>
    make((b) => {
        // A little curved, like something that has been in a book for twenty years
        for (const [z, color] of [
            [0, PAPER],
            [-0.02, '#e9e0ee'],
        ] as const) {
            const sheet = new PlaneGeometry(1, PAGE_H, 10, 12);
            const at = sheet.attributes.position;
            for (let i = 0; i < at.count; i++) {
                const [x, y] = [at.getX(i), at.getY(i)];
                at.setZ(i, x * x * 0.22 + y * y * 0.05 + z);
            }
            sheet.computeVertexNormals();
            if (z) {
                // The back looks the other way.
                const index = sheet.index!;
                for (let i = 0; i < index.count; i += 3) {
                    const a = index.getX(i);
                    index.setX(i, index.getX(i + 1));
                    index.setX(i + 1, a);
                }
                sheet.computeVertexNormals();
            }
            b.add(sheet, color, { pos: [0, PAGE_H / 2, 0] });
        }
        // The edge of the book it was torn out of
        for (let y = 0.05; y < PAGE_H; y += 0.1)
            b.add(ball(0.014, 8), FOLD, { pos: [-0.46, y, 0.06] });
    });
/** The folds over and under the eyes, and the eyes. */
const buildFace = (look: Look) =>
    make((b) => {
        for (const side of [-1, 1]) {
            b.add(ball(0.05, 14), INK, {
                pos: [side * 0.17, 0.86, 0.03],
                scale: [0.8, look === 'glad' ? 0.35 : 1, 0.35],
            });
            if (look !== 'glad')
                b.add(ball(0.016, 8), '#ffffff', {
                    pos: [side * 0.17 + 0.012, 0.885, 0.048],
                });
            const tilt = look === 'cross' ? -0.5 : look === 'sad' ? 0.45 : 0.1;
            b.box(0.2, 0.022, 0.03, FOLD, side * 0.18, 0.955, 0.03, {
                rot: [0, 0, -side * tilt],
            });
            b.box(0.15, 0.012, 0.03, FOLD, side * 0.19, 0.77, 0.03, {
                rot: [0, 0, -side * tilt * 0.6],
            });
        }
        b.add(new TorusGeometry(0.11, 0.013, 6, 18, Math.PI * 0.8), '#8d7c9c', {
            pos: [0, look === 'glad' ? 0.66 : 0.54, 0.03],
            rot: [0, 0, look === 'glad' ? Math.PI * 1.1 : Math.PI * 0.1],
        });
    });

const LOOKS: readonly Look[] = ['sad', 'cross', 'glad'];
export function Page({
    street,
    at,
    size,
    look = () => 'sad',
    lean = () => 0,
    turn = () => 0,
}: {
    street: Pick<StreetState, 'materials' | 'calm'>;
    /** The middle of its foot. Nothing: it is not there. */
    at: () => Point | undefined;
    /** How wide it is, in metres. */
    size: () => number;
    look?: () => Look;
    lean?: () => number;
    turn?: () => number;
}) {
    const [sheet] = useState(buildSheet);
    const [faces] = useState(() => LOOKS.map(buildFace));
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
        const own = group.current;
        if (!own) return;
        const spot = at();
        own.visible = !!spot;
        if (!spot) return;
        const time = street.calm ? 0 : clock.elapsedTime;
        own.position.set(
            spot.x,
            spot.y + Math.sin(time * 1.1) * 0.02 * size(),
            spot.z,
        );
        own.rotation.set(
            lean(),
            turn() + Math.sin(time * 0.7) * 0.05,
            Math.sin(time * 0.9) * 0.03,
        );
        own.scale.setScalar(size());
        const now = look();
        own.children.forEach((child, i) => {
            if (i) child.visible = LOOKS[i - 1] === now;
        });
    });
    const { cloth } = street.materials;
    return (
        <group ref={group} visible={false}>
            <mesh geometry={sheet} material={cloth} />
            {faces.map((face, i) => (
                <mesh key={i} geometry={face} material={cloth} />
            ))}
        </group>
    );
}
