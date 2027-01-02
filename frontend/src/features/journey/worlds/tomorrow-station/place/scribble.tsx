/** Scribble: a heap of paper that somebody threw away, with one big eye and one small one. */
import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import {
    ConeGeometry,
    MathUtils,
    MeshBasicMaterial,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import { Disc } from '@/features/town/components/disc';
import { ball, INK, make, WHITE } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';

export type ScribbleMood = 'smirk' | 'happy' | 'sad';
export type ScribbleAct = 'stand' | 'munch' | 'walk' | 'throw' | 'hug';
export type ScribbleAt = {
    x: number;
    y?: number;
    z: number;
    face: number;
    /** How high the ground is there: the shadow lies on it. */
    ground?: number;
    /** Times as big as you would expect. */
    size?: number;
};

const SHEETS = ['#fffaf0', '#f6ecd8', '#ece2f2', '#fdf3e2'];
const buildBody = () =>
    make((b) => {
        b.blob(0.5, SHEETS[1], 0, 0.58, 0, { facets: 1, rot: [0.3, 0.5, 0.2] });
        b.blob(0.42, SHEETS[0], 0, 1, 0, { facets: 1, rot: [0.8, 0.1, 0.4] });
        // Crumpled sheets that stick out on all sides, thinner at the top
        for (let i = 0; i < 46; i++) {
            const up = (i + 0.5) / 46;
            const a = i * 2.4;
            const r = (0.56 - up * 0.2) * (0.94 + (i % 5) * 0.035);
            const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
            // Not before the face
            if (z > 0.24 && Math.abs(x) < 0.36 && up > 0.55) continue;
            const size = 0.24 + (i % 4) * 0.045;
            b.box(
                size,
                size * 1.15,
                0.025,
                SHEETS[i % 4],
                x,
                0.12 + up * 1.18,
                z,
                { rot: [-0.55 + (i % 3) * 0.34, a, (i % 7) * 0.3 - 0.9] },
            );
        }
        for (const [x, z, turn, tilt] of [
            [-0.18, 0, 0.3, 0.42],
            [0.05, -0.1, 1.4, -0.12],
            [0.24, 0.02, 2.4, -0.5],
        ])
            b.add(new ConeGeometry(0.15, 0.44, 4), SHEETS[3], {
                pos: [x, 1.46, z],
                rot: [0, turn, tilt],
            });
        // At the feet it is a train of loose leaves.
        for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            b.box(
                0.34,
                0.02,
                0.28,
                SHEETS[i % 4],
                Math.sin(a) * 0.52,
                0.03 + (i % 3) * 0.02,
                Math.cos(a) * 0.5,
                { rot: [0.12, a, 0] },
            );
        }
    });
/** Lines of writing that run all over the body, and curls where somebody lost the thread. */
const buildInk = () =>
    make((b) => {
        for (const [x, y, r] of [
            [-0.24, 0.5, 0.09],
            [0.2, 0.42, 0.07],
            [0.02, 0.28, 0.055],
        ]) {
            for (const k of [1, 0.5])
                b.add(new TorusGeometry(r * k, 0.011, 4, 14, 5.2), '#5b4a86', {
                    pos: [x, y, 0.57 - Math.abs(x) * 0.25],
                    rot: [-0.1, x * 0.8, k * 3],
                });
        }
        for (let i = 0; i < 5; i++)
            b.box(
                0.2 - (i % 2) * 0.06,
                0.016,
                0.01,
                '#5b4a86',
                0.05 + (i % 2) * 0.05,
                0.6 - i * 0.05,
                0.585,
            );
    });
const buildFace = (mood: ScribbleMood) =>
    make((b) => {
        const eye = (x: number, r: number, color: string, side: number) => {
            b.add(ball(r, 18), WHITE, {
                pos: [x, 1.06, 0.4],
                scale: [1, 1.05, 0.5],
            });
            b.add(new TorusGeometry(r * 0.98, 0.022, 6, 22), color, {
                pos: [x, 1.06, 0.43],
            });
            b.add(ball(r * 0.64, 14), color, {
                pos: [x, 1.05 - (mood === 'sad' ? 0.03 : 0), 0.44],
                scale: [1, 1, 0.5],
            });
            b.add(ball(r * 0.4, 12), INK, {
                pos: [x, 1.05 - (mood === 'sad' ? 0.03 : 0), 0.49],
                scale: [1, 1, 0.45],
            });
            b.add(ball(r * 0.13, 8), WHITE, {
                pos: [x + r * 0.16, 1.05 + r * 0.2, 0.53],
            });
            const tilt = { smirk: -0.35, happy: 0.15, sad: 0.5 }[mood];
            b.box(r * 1.7, 0.035, 0.03, INK, x, 1.1 + r, 0.45, {
                rot: [0, 0, side * tilt],
            });
        };
        eye(-0.17, 0.17, '#f0b62f', 1);
        eye(0.19, 0.12, '#2f9a94', -1);
        if (mood === 'sad')
            b.add(new TorusGeometry(0.09, 0.02, 6, 14, Math.PI), INK, {
                pos: [0.02, 0.72, 0.47],
            });
        else {
            const wide = mood === 'happy' ? 0.15 : 0.13;
            b.add(ball(wide, 16), '#7f1d3c', {
                pos: [mood === 'smirk' ? 0.05 : 0.01, 0.79, 0.4],
                scale: [1.15, 0.72, 0.5],
                rot: [0, 0, mood === 'smirk' ? 0.24 : 0],
            });
            b.add(ball(wide * 0.55, 10), '#f08aa4', {
                pos: [0.03, 0.74, 0.45],
                scale: [1.1, 0.5, 0.5],
            });
            for (const x of [-0.06, 0.04, 0.13])
                b.add(new ConeGeometry(0.032, 0.06, 3), WHITE, {
                    pos: [x, 0.86, 0.455],
                    rot: [Math.PI, 0, 0],
                });
        }
    });
const buildArm = () =>
    make((b) => {
        for (let i = 0; i < 5; i++)
            b.box(
                0.2 + (i % 2) * 0.05,
                0.2,
                0.1,
                SHEETS[i % 4],
                0,
                -0.14 * i - 0.14,
                (i % 2) * 0.03,
                { rot: [0.2 * (i % 3), i * 0.7, 0.24 * ((i % 3) - 1)] },
            );
        for (const x of [-0.09, 0, 0.09])
            b.add(new ConeGeometry(0.05, 0.2, 4), SHEETS[0], {
                pos: [x, -0.84, 0.02],
                rot: [Math.PI, 0, x * 3],
            });
    });

const ARMS: Record<ScribbleAct, readonly [x: number, z: number]> = {
    stand: [-0.25, 0.5],
    munch: [-1.9, 0.12],
    walk: [-0.9, 0.35],
    throw: [-2.7, 0.35],
    hug: [-1.25, -0.25],
};

export function Scribble({
    street,
    at,
    act = () => 'stand',
    mood = () => 'smirk',
    shade = () => false,
}: {
    street: StreetState;
    /** Read in every frame. Nothing: not there. */
    at: () => ScribbleAt | undefined;
    act?: () => ScribbleAct;
    mood?: () => ScribbleMood;
    /** Only a shadow with two lights for eyes. */
    shade?: () => boolean;
}) {
    const [parts] = useState(() => ({
        body: buildBody(),
        ink: buildInk(),
        arm: buildArm(),
        smirk: buildFace('smirk'),
        happy: buildFace('happy'),
        sad: buildFace('sad'),
        /** All you see of a shadow. */
        slits: make((b) => {
            for (const [x, w] of [
                [-0.17, 0.2],
                [0.17, 0.14],
            ])
                b.box(w, 0.05, 0.03, '#fff3b8', x, 1.05, 0.5, {
                    rot: [0, 0, x],
                });
        }),
    }));
    const [dark] = useState(() => {
        const made = new MeshBasicMaterial({ color: INK });
        street.onDispose(() => made.dispose());
        return made;
    });
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const arms = useRef<(Group | null)[]>([]);
    const cloth = useRef<(Mesh | null)[]>([]);
    const faces = useRef<Partial<Record<ScribbleMood | 'slits', Mesh | null>>>(
        {},
    );
    const ink = useRef<Mesh>(null);
    const shadow = useRef<Mesh>(null);
    useFrame(({ clock }, dt) => {
        if (!root.current || !rig.current) return;
        const spot = at();
        root.current.visible = !!spot;
        if (shadow.current) shadow.current.visible = !!spot;
        if (!spot) {
            const last = street.heads.get('scribble');
            if (last) street.setHead('scribble', { ...last, seen: false });
            return;
        }
        const { x, ground = 0, y = ground, z, face, size = 1 } = spot;
        const time = street.calm ? 0 : clock.elapsedTime;
        const does = act();
        const talks = street.speaks('scribble');
        root.current.position.set(x, y, z);
        root.current.rotation.y = face;
        root.current.scale.setScalar(size);
        shadow.current?.position.set(x, ground + 0.035, z);
        shadow.current?.scale.setScalar(size * 1.5);
        street.setHead('scribble', { x, y: y + 1.5 * size, z, seen: true });
        const beat =
            does === 'walk'
                ? Math.sin(time * 11)
                : does === 'munch'
                  ? Math.sin(time * 15)
                  : talks
                    ? Math.sin(time * 9)
                    : Math.sin(time * 2.2) * 0.4;
        rig.current.scale.set(1 - beat * 0.03, 1 + beat * 0.04, 1);
        rig.current.rotation.z =
            does === 'walk' ? Math.sin(time * 5.5) * 0.09 : 0;
        const [ax, az] = ARMS[does];
        arms.current.forEach((arm, i) => {
            if (!arm) return;
            const side = i ? 1 : -1;
            const k = 1 - Math.exp(-11 * dt);
            arm.rotation.x = MathUtils.lerp(
                arm.rotation.x,
                ax + (does === 'munch' || talks ? beat * 0.25 * side : 0),
                k,
            );
            arm.rotation.z = MathUtils.lerp(arm.rotation.z, side * az, k);
        });
        const hidden = shade();
        const now = hidden ? 'slits' : mood();
        for (const [name, mesh] of Object.entries(faces.current))
            if (mesh) mesh.visible = name === now;
        for (const mesh of cloth.current)
            if (mesh) mesh.material = hidden ? dark : street.materials.cloth;
        if (ink.current) ink.current.visible = !hidden;
    });
    const { cloth: paper, bright } = street.materials;
    return (
        <>
            <group ref={root} visible={false}>
                <group ref={rig}>
                    <mesh
                        ref={(mesh) => {
                            cloth.current[0] = mesh;
                        }}
                        geometry={parts.body}
                        material={paper}
                    />
                    <mesh ref={ink} geometry={parts.ink} material={paper} />
                    {(['smirk', 'happy', 'sad', 'slits'] as const).map(
                        (name) => (
                            <mesh
                                key={name}
                                ref={(mesh) => {
                                    faces.current[name] = mesh;
                                }}
                                geometry={parts[name]}
                                material={name === 'slits' ? bright : paper}
                            />
                        ),
                    )}
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(group) => {
                                arms.current[i] = group;
                            }}
                            position={[side * 0.46, 0.96, 0.05]}
                        >
                            <mesh
                                ref={(mesh) => {
                                    cloth.current[i + 1] = mesh;
                                }}
                                geometry={parts.arm}
                                material={paper}
                            />
                        </group>
                    ))}
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}
