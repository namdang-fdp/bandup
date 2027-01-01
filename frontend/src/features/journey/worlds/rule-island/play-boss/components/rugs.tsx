/** What stands on the carpets in the first round, big enough to know it from afar. */
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import {
    BoxGeometry,
    SphereGeometry,
    TorusGeometry,
    type Group,
    type Mesh,
} from 'three';
import type { Batch } from '@/features/town/engine/batch';
import type { StreetState } from '../../../../street/engine/state';
import { TOP_Y } from '../../place/tower';
import { drawBell, useMade } from '../../place/things';
import { RUG, RUGS } from '../data/map';
import type { Thing } from '../data/talk';
import type { BossRun } from '../engine/run';

type Props = { street: StreetState<BossRun> };
const WOOD = '#b87a52';
const INK = '#351d2d';
const PAPER = '#fffaf7';

const DRAWN: Record<Thing, (b: Batch) => void> = {
    sheep: (b) => {
        for (const [x, y, z, r] of [
            [0, 0.62, 0, 0.42],
            [-0.3, 0.6, 0, 0.34],
            [0.3, 0.6, 0, 0.34],
            [0, 0.86, 0, 0.28],
        ])
            b.blob(r, '#fff8ee', x, y, z, { facets: 2 });
        b.add(new SphereGeometry(0.2, 12, 9), '#4b3a52', {
            pos: [0.62, 0.72, 0.1],
            scale: [1.1, 1, 0.9],
        });
        for (const x of [-0.3, 0.3])
            for (const z of [-0.14, 0.14])
                b.cyl(0.05, 0.05, 0.36, '#4b3a52', x, 0, z, { sides: 7 });
        b.add(new SphereGeometry(0.03, 6, 5), PAPER, {
            pos: [0.72, 0.78, 0.26],
        });
    },
    ship: (b) => {
        b.add(
            new SphereGeometry(
                0.62,
                14,
                7,
                0,
                Math.PI * 2,
                Math.PI / 2,
                Math.PI / 2,
            ),
            '#d8433f',
            { pos: [0, 0.62, 0], scale: [1.3, 0.85, 0.6] },
        );
        b.box(1.4, 0.06, 0.6, PAPER, 0, 0.6, 0);
        b.box(0.7, 0.34, 0.4, PAPER, -0.05, 0.66, 0);
        b.cyl(0.09, 0.1, 0.32, '#3f8f95', 0.12, 1, 0);
        b.cyl(0.09, 0.1, 0.26, '#3f8f95', -0.2, 1, 0);
    },
    bed: (b) => {
        b.box(1.5, 0.2, 0.8, '#8ea5b8', 0, 0.2, 0);
        b.box(1.44, 0.16, 0.76, PAPER, 0, 0.4, 0);
        b.box(0.1, 0.8, 0.84, WOOD, -0.76, 0.1, 0);
        b.box(0.1, 0.5, 0.84, WOOD, 0.76, 0.1, 0);
        b.box(0.36, 0.14, 0.56, '#eaf4fb', -0.48, 0.56, 0);
        b.box(0.9, 0.08, 0.8, '#b59ad8', 0.26, 0.55, 0);
    },
    bell: (b) => {
        b.at(0, 1.35, 0, 0, () => drawBell(b));
        b.cyl(0.05, 0.05, 1.5, WOOD, -0.66, 0, 0, { sides: 7 });
        b.box(0.8, 0.07, 0.07, WOOD, -0.3, 1.44, 0);
    },
    ball: (b) => {
        b.add(new SphereGeometry(0.52, 20, 14), '#e0485a', {
            pos: [0, 0.52, 0],
        });
        b.add(new TorusGeometry(0.525, 0.05, 6, 26), PAPER, {
            pos: [0, 0.52, 0],
            rot: [0.5, 0.4, 0],
        });
        b.add(new TorusGeometry(0.525, 0.05, 6, 26), '#fbd452', {
            pos: [0, 0.52, 0],
            rot: [1.9, 0.2, 0],
        });
    },
    bowl: (b) => {
        b.add(
            new SphereGeometry(
                0.6,
                18,
                9,
                0,
                Math.PI * 2,
                Math.PI / 2,
                Math.PI / 2,
            ),
            '#3f7fd0',
            { pos: [0, 0.68, 0], scale: [1, 0.95, 1] },
        );
        b.cyl(0.25, 0.3, 0.12, '#3f7fd0', 0, 0, 0);
        b.cyl(0.56, 0.56, 0.05, '#fff4e6', 0, 0.63, 0, { sides: 20 });
        b.add(new TorusGeometry(0.59, 0.04, 6, 24), PAPER, {
            pos: [0, 0.69, 0],
            rot: [Math.PI / 2, 0, 0],
        });
        for (const z of [-0.06, 0.08])
            b.cyl(0.03, 0.02, 1.1, WOOD, 0.3, 0.62, z, {
                sides: 6,
                rot: [0, 0, 1.15],
            });
    },
    basin: (b) => {
        b.cyl(0.3, 0.38, 0.5, PAPER, 0, 0, 0, { sides: 14 });
        b.add(
            new SphereGeometry(
                0.62,
                18,
                8,
                0,
                Math.PI * 2,
                Math.PI / 2,
                Math.PI / 2,
            ),
            PAPER,
            { pos: [0, 0.86, 0], scale: [1, 0.6, 1] },
        );
        b.cyl(0.55, 0.55, 0.05, '#6ec6df', 0, 0.82, 0, { sides: 20 });
        b.tube(
            [
                [0, 0.8, -0.58],
                [0, 1.35, -0.5],
                [0, 1.32, -0.15],
            ],
            0.06,
            '#8d8496',
        );
        b.add(new SphereGeometry(0.07, 8, 6), '#6ec6df', {
            pos: [0, 1.1, -0.13],
            scale: [0.8, 1.5, 0.8],
        });
    },
    eyes: (b) => {
        for (const x of [-0.42, 0.42]) {
            b.add(new SphereGeometry(0.38, 16, 12), PAPER, {
                pos: [x, 0.7, 0],
                scale: [1, 1.15, 0.6],
            });
            b.add(new SphereGeometry(0.19, 12, 9), '#4f7fc4', {
                pos: [x + 0.04, 0.68, 0.18],
                scale: [1, 1.1, 0.5],
            });
            b.add(new SphereGeometry(0.1, 10, 7), INK, {
                pos: [x + 0.05, 0.67, 0.26],
                scale: [1, 1.1, 0.5],
            });
            b.add(new BoxGeometry(0.62, 0.09, 0.1), INK, {
                pos: [x, 1.26, 0.05],
                rot: [0, 0, x > 0 ? -0.15 : 0.15],
            });
        }
    },
    watch: (b) => {
        b.cyl(0.46, 0.46, 0.16, '#f0b93f', 0, 0.62, 0, {
            rot: [Math.PI / 2 - 0.35, 0, 0],
            sides: 22,
        });
        b.cyl(0.38, 0.38, 0.18, PAPER, 0, 0.62, 0.02, {
            rot: [Math.PI / 2 - 0.35, 0, 0],
            sides: 22,
        });
        b.box(0.05, 0.26, 0.03, INK, 0, 0.72, 0.13, { rot: [-0.35, 0, 0] });
        b.box(0.2, 0.05, 0.03, INK, 0.1, 0.67, 0.13, { rot: [-0.35, 0, 0] });
        b.box(0.36, 0.5, 0.09, '#a32748', 0, 1.05, -0.17, {
            rot: [-0.35, 0, 0],
        });
        b.box(0.36, 0.5, 0.09, '#a32748', 0, -0.1, 0.24, {
            rot: [-0.35, 0, 0],
        });
    },
    chair: (b) => {
        b.box(0.8, 0.12, 0.75, WOOD, 0, 0.5, 0);
        b.box(0.8, 0.85, 0.1, WOOD, 0, 0.6, -0.34);
        for (const x of [-0.33, 0.33])
            for (const z of [-0.3, 0.3]) b.box(0.09, 0.5, 0.09, WOOD, x, 0, z);
        b.box(0.66, 0.1, 0.6, '#e0485a', 0, 0.62, 0.03);
    },
    mic: (b) => {
        b.cyl(0.32, 0.36, 0.08, INK, 0, 0, 0, { sides: 16 });
        b.cyl(0.04, 0.04, 1.1, '#8d8496', 0, 0.06, 0, { sides: 8 });
        b.add(new SphereGeometry(0.24, 14, 10), '#d5d3dd', {
            pos: [0, 1.32, 0.05],
            scale: [1, 1.15, 1],
        });
        b.cyl(0.14, 0.1, 0.2, '#e0485a', 0, 1, 0.03, { sides: 12 });
    },
    plain: () => {},
    plain2: () => {},
};
const KINDS = (Object.keys(DRAWN) as Thing[]).filter(
    (kind) => !kind.startsWith('plain'),
);
const RED = '#c43a5c';
const BLUE = '#4f7fc4';

function Model({ street, kind }: Props & { kind: Thing }) {
    const all = useRef<Group>(null);
    const shape = useMade(street, DRAWN[kind]);
    useFrame(({ clock }) => {
        const at = street.run.arena.rugs.indexOf(kind);
        if (!all.current) return;
        all.current.visible = at >= 0 && street.run.onTop;
        if (at < 0) return;
        const { x, z } = RUGS[at];
        all.current.position.set(x, TOP_Y, z - 0.55);
        all.current.rotation.y =
            0.2 +
            (street.calm ? 0 : Math.sin(clock.elapsedTime * 1.2 + at) * 0.1);
    });
    return (
        <group ref={all} visible={false}>
            <mesh geometry={shape} material={street.materials.toon} />
        </group>
    );
}

export function Rugs({ street }: Props) {
    const rugs = useRef<(Group | null)[]>([]);
    const fills = useRef<(Mesh | null)[]>([]);
    const draw = (color: string) => (b: Batch) => {
        b.cyl(RUG, RUG, 0.05, color, 0, 0, 0, { sides: 30 });
        b.add(new TorusGeometry(RUG - 0.14, 0.05, 4, 34), '#fbd452', {
            pos: [0, 0.05, 0],
            rot: [Math.PI / 2, 0, 0],
            scale: [1, 1, 0.4],
        });
    };
    const red = useMade(street, draw(RED));
    const blue = useMade(street, draw(BLUE));
    const ring = useMade(street, (b) =>
        b.cyl(RUG - 0.22, RUG - 0.22, 0.02, '#9fe0b0', 0, 0, 0, { sides: 30 }),
    );
    useFrame(() => {
        const { arena, onTop } = street.run;
        rugs.current.forEach((rug, i) => {
            const thing = arena.rugs[i];
            if (!rug) return;
            rug.visible = onTop && !!thing;
            rug.children[0].visible = thing !== 'plain';
            rug.children[1].visible = thing === 'plain';
            const fill = fills.current[i];
            if (!fill) return;
            const part = arena.stays.rug === i ? arena.stays.part : 0;
            fill.visible = part > 0.02;
            fill.scale.set(part || 0.01, 1, part || 0.01);
        });
    });
    const { toon } = street.materials;
    return (
        <>
            {RUGS.map(({ x, z }, i) => (
                <group
                    key={x}
                    ref={(group) => {
                        rugs.current[i] = group;
                    }}
                    position={[x, TOP_Y, z]}
                    visible={false}
                >
                    <mesh geometry={red} material={toon} />
                    <mesh geometry={blue} material={toon} />
                    <mesh
                        ref={(mesh) => {
                            fills.current[i] = mesh;
                        }}
                        geometry={ring}
                        material={toon}
                        position-y={0.06}
                    />
                </group>
            ))}
            {KINDS.map((kind) => (
                <Model key={kind} street={street} kind={kind} />
            ))}
        </>
    );
}
