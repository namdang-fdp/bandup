/** All of the train that moves or changes, as `run.train` tells it. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    MathUtils,
    MeshBasicMaterial,
    PlaneGeometry,
    type Group,
    type Mesh,
} from 'three';
import { make } from '../../../../street/engine/models';
import type { Printed } from '../../../../street/engine/pictures';
import type { StreetState } from '../../../../street/engine/state';
import { PAINT } from '../carriages';
import type { TrainRun } from '../engine/look';
import { buildLand, PACE, TILE } from '../engine/land';
import {
    buildBox,
    buildBread,
    buildHand,
    buildHourglass,
    buildPebble,
    buildPot,
    buildScrew,
    buildSuitcase,
} from '../engine/models';
import { trainPictures, writeTime } from '../engine/pictures';
import { clockOf } from '../logic/time';
import {
    BOX,
    BREAD,
    CLOCK,
    DIALS,
    HANDLE,
    HOURGLASS,
    LIST,
    LOCKER,
    PICTURE,
    POT,
    RACK,
    SUITCASE,
    TABLES,
    WINDOW,
    WINDOWS,
} from '../map';

type Props = { street: StreetState<TrainRun> };
/** Paper and glass that get dark with everything else. */
const Picture = ({
    street,
    of,
    z = 0,
}: Props & { of: Printed; z?: number }) => (
    <mesh geometry={of.shape} position-z={z} layers={1}>
        <meshToonMaterial
            map={of.map}
            gradientMap={street.materials.ramp}
            emissive="#ffffff"
            emissiveMap={of.map}
            emissiveIntensity={0.12}
        />
    </mesh>
);
const ease = (now: number, to: number, dt: number, quick = 7) =>
    now + (to - now) * (1 - Math.exp(-quick * dt));

/** The land goes by. In the tunnel there is none. */
function Land({ street }: Props) {
    const [shape] = useState(buildLand);
    const [glass] = useState(
        () =>
            new MeshBasicMaterial({
                color: '#bfe6ff',
                transparent: true,
                opacity: 0.16,
                depthWrite: false,
            }),
    );
    const [panes] = useState(() =>
        WINDOWS.map(([x, w]) => ({ x, shape: new PlaneGeometry(w, 0.92) })),
    );
    const root = useRef<Group>(null);
    const gone = useRef(0);
    useEffect(
        () => () => {
            glass.dispose();
        },
        [glass],
    );
    useFrame((_, dt) => {
        if (!root.current) return;
        const { speed, dark } = street.run.train;
        root.current.visible = !dark;
        if (street.paused) return;
        const quick = street.calm ? speed * 0.25 : speed;
        gone.current =
            (gone.current + quick * PACE * Math.min(dt, 0.05) + TILE) % TILE;
        root.current.position.x = gone.current;
    });
    return (
        <>
            <group ref={root}>
                {[-2, -1, 0, 1, 2].map((i) => (
                    <mesh
                        key={i}
                        geometry={shape}
                        material={street.materials.toon}
                        position-x={TILE / 2 + i * TILE}
                    />
                ))}
            </group>
            {panes.map(({ x, shape: own }) => (
                <mesh
                    key={x}
                    geometry={own}
                    material={glass}
                    layers={1}
                    position={[x, 1.31, -2.16]}
                />
            ))}
        </>
    );
}

/** What time it is, over every door. */
function Dials({ street }: Props) {
    const { time } = trainPictures(street);
    const [frame] = useState(() =>
        make((b) => b.box(0.72, 0.36, 0.08, PAINT.gold, 0, -0.18, -0.05)),
    );
    const shown = useRef('');
    useFrame(() => {
        const text = clockOf(street.run.train.minutes);
        if (text === shown.current) return;
        shown.current = text;
        writeTime(time, text);
    });
    return DIALS.map(({ x, y, z }) => (
        <group key={x} position={[x, y, z]}>
            <mesh geometry={frame} material={street.materials.cloth} />
            <mesh geometry={time.shape} position-z={0.005} layers={1}>
                <meshBasicMaterial map={time.map} />
            </mesh>
        </group>
    ));
}

function GreatClock({ street }: Props) {
    const { face } = trainPictures(street);
    const [hour] = useState(() => buildHand(0.3, 0.05));
    const [minute] = useState(() => buildHand(0.45, 0.035));
    const [door] = useState(() =>
        make((b) => {
            for (let i = 0; i < 16; i++) {
                const a = (i * Math.PI) / 8;
                b.box(
                    0.25,
                    0.05,
                    0.03,
                    '#ffe3a0',
                    0.6 + Math.sin(a) * 0.6,
                    Math.cos(a) * 0.6 - 0.025,
                    0,
                    {
                        rot: [0, 0, -a],
                    },
                );
            }
        }),
    );
    const hands = useRef<Group>(null);
    const big = useRef<Mesh>(null);
    const small = useRef<Mesh>(null);
    const pane = useRef<Group>(null);
    useFrame((_, dt) => {
        const { train } = street.run;
        if (!hands.current || !big.current || !small.current || !pane.current)
            return;
        hands.current.visible = train.hands;
        const at = train.shows ?? train.minutes;
        big.current.rotation.z = (-at / 60) * Math.PI * 2;
        small.current.rotation.z = (-(5 + at / 60) / 12) * Math.PI * 2;
        pane.current.visible = !!train.open;
        pane.current.rotation.y = ease(
            pane.current.rotation.y,
            train.open ? -1.9 : 0,
            dt,
        );
    });
    const { cloth } = street.materials;
    return (
        <group position={[CLOCK.x, CLOCK.y, CLOCK.z]}>
            <Picture street={street} of={face} z={0.05} />
            <group ref={hands} position-z={0.08}>
                <mesh ref={small} geometry={hour} material={cloth} />
                <mesh
                    ref={big}
                    geometry={minute}
                    material={cloth}
                    position-z={0.025}
                />
            </group>
            <group ref={pane} position={[-0.62, 0, 0.1]}>
                <mesh geometry={door} material={cloth} />
            </group>
        </group>
    );
}

/** In the corner, and nobody looks at it. */
function Glass({ street }: Props) {
    const [parts] = useState(buildHourglass);
    const root = useRef<Group>(null);
    const low = useRef<Mesh>(null);
    const high = useRef<Mesh>(null);
    useFrame(() => {
        const { sand, turned, grown = 0, minutes } = street.run.train;
        const part = sand ?? 1 - Math.min(1, minutes / 40);
        if (!root.current || !low.current || !high.current) return;
        root.current.rotation.z = (turned ?? 0) * Math.PI;
        const size = 1 + grown * 1.62;
        root.current.scale.setScalar(size);
        root.current.position.y = HOURGLASS.y + 0.34 * size;
        // Nothing of the sand may be quite flat: it would flicker.
        low.current.scale.setScalar(Math.max(0.05, 1 - part));
        high.current.scale.setScalar(Math.max(0.05, part));
    });
    const { cloth, bright } = street.materials;
    return (
        <group
            ref={root}
            position={[HOURGLASS.x, HOURGLASS.y + 0.34, HOURGLASS.z]}
        >
            <mesh geometry={parts.frame} material={cloth} />
            <mesh
                ref={low}
                geometry={parts.sand}
                material={bright}
                position-y={-0.245}
                rotation-x={Math.PI}
            />
            <mesh
                ref={high}
                geometry={parts.sand}
                material={bright}
                position-y={0.015}
            />
            <mesh geometry={parts.glass} layers={1}>
                <meshBasicMaterial
                    color="#d9f1ff"
                    transparent
                    opacity={0.3}
                    depthWrite={false}
                />
            </mesh>
        </group>
    );
}

/** Things that are not where they were. */
function Things({ street }: Props) {
    const pictures = trainPictures(street);
    const [parts] = useState(() => ({
        suitcase: buildSuitcase(),
        whole: buildBread(false),
        cut: buildBread(true),
        pot: buildPot(),
        screw: buildScrew(),
        ...buildBox(),
        pane: make((b) => {
            b.box(1.86, 0.07, 0.05, PAINT.gold, 0, 0, 0);
            b.box(0.05, 0.9, 0.04, PAINT.gold, 0, 0, 0);
            b.box(0.2, 0.05, 0.08, PAINT.woodDark, 0, 0.02, 0.03);
        }),
        frame: make((b) =>
            b.box(0.98, 0.69, 0.05, PAINT.gold, 0, -0.345, -0.04),
        ),
        hole: make((b) =>
            b.box(0.98, 0.69, 0.012, '#c9909a', 0, -0.345, -0.04),
        ),
        handle: make((b) => {
            b.cyl(0.03, 0.03, 0.36, PAINT.steel, 0, 0, 0);
            b.box(0.34, 0.08, 0.08, '#e0312f', 0, 0.34, 0);
        }),
        door: make((b) => {
            b.box(1.14, 1.9, 0.05, '#6f9da3', 0.57, 0, 0);
            b.box(0.05, 0.18, 0.05, PAINT.gold, 1.02, 0.95, 0.05);
            for (let i = 0; i < 4; i++)
                b.box(0.6, 0.03, 0.01, '#3c5a60', 0.57, 1.5 + i * 0.08, 0.03);
        }),
        soup: make((b) => {
            b.blob(0.42, '#e8903c', 0, 0, 0, {
                scale: [1, 0.04, 0.8],
                facets: 2,
            });
        }),
    }));
    const refs = useRef<Record<string, Group | Mesh | null>>({});
    useFrame((_, dt) => {
        const { train } = street.run;
        const {
            suitcase,
            pane,
            whole,
            cut,
            pot,
            screw,
            lid,
            box,
            sea,
            hidden,
            hole,
            handle,
            door,
            soup,
        } = refs.current;
        if (!suitcase || !lid || !box || !handle || !door || !pane) return;
        suitcase.visible = !!train.suitcase;
        const up = train.suitcase === 'rack';
        suitcase.position.set(
            up ? RACK.x : SUITCASE.x,
            up ? RACK.y + 0.02 : 0,
            up ? RACK.z : SUITCASE.z,
        );
        pane.position.y = ease(
            pane.position.y,
            train.window === 'open' ? 1.66 : 0.88,
            dt,
        );
        whole!.visible = train.bread !== 'cut';
        cut!.visible = train.bread === 'cut';
        pot!.visible = train.pot !== false;
        screw!.visible = !!train.screw;
        sea!.visible = train.sea !== false;
        hole!.visible = train.sea === false;
        hidden!.visible = train.sea === false;
        const tipped = train.box === 'tipped';
        box.visible = train.box !== 'gone';
        box.rotation.x = ease(box.rotation.x, tipped ? 1.1 : 0, dt);
        box.scale.setScalar(tipped ? 1.45 : 1);
        box.position.set(
            BOX.x,
            tipped ? 0.2 : BOX.y,
            BOX.z + (tipped ? 0.75 : 0),
        );
        lid.rotation.x = ease(lid.rotation.x, tipped ? -2.5 : 0, dt);
        handle.rotation.x = ease(handle.rotation.x, train.brake ? 1.9 : 0, dt);
        door.rotation.y = ease(door.rotation.y, train.locker ? -2 : 0, dt, 4);
        soup!.visible = !!train.soup;
        soup!.children.forEach((each, i) => {
            const on = (train.soup ?? 0) * 9 - i;
            each.visible = on > 0;
            each.scale.setScalar(Math.max(0.1, Math.min(1, on)));
        });
    });
    const { cloth, bright } = street.materials;
    return (
        <>
            <mesh
                ref={(own) => {
                    refs.current.suitcase = own;
                }}
                geometry={parts.suitcase}
                material={cloth}
            />
            <mesh
                ref={(own) => {
                    refs.current.pane = own;
                }}
                geometry={parts.pane}
                material={cloth}
                position={[WINDOW.x, 0.88, -2.1]}
            />
            <mesh
                ref={(own) => {
                    refs.current.whole = own;
                }}
                geometry={parts.whole}
                material={cloth}
                position={[BREAD.x, BREAD.y, BREAD.z]}
            />
            <mesh
                ref={(own) => {
                    refs.current.cut = own;
                }}
                geometry={parts.cut}
                material={cloth}
                position={[BREAD.x, BREAD.y, BREAD.z]}
            />
            <mesh
                ref={(own) => {
                    refs.current.pot = own;
                }}
                geometry={parts.pot}
                material={cloth}
                position={[POT.x, POT.y + 0.06, POT.z]}
            />
            <mesh
                ref={(own) => {
                    refs.current.screw = own;
                }}
                geometry={parts.screw}
                material={bright}
                position={[TABLES[1].x + 0.1, 0.01, -0.5]}
            />
            <group
                ref={(own) => {
                    refs.current.box = own;
                }}
                position={[BOX.x, BOX.y, BOX.z]}
            >
                <mesh geometry={parts.box} material={cloth} />
                <mesh
                    ref={(own) => {
                        refs.current.lid = own;
                    }}
                    geometry={parts.lid}
                    material={cloth}
                    position={[0, 0.23, -0.16]}
                />
            </group>
            <group position={[PICTURE.x, PICTURE.y, PICTURE.z]}>
                <group
                    ref={(own) => {
                        refs.current.sea = own;
                    }}
                >
                    <mesh geometry={parts.frame} material={cloth} />
                    <Picture street={street} of={pictures.sea} z={0.01} />
                </group>
                <mesh
                    ref={(own) => {
                        refs.current.hole = own;
                    }}
                    geometry={parts.hole}
                    material={cloth}
                />
            </group>
            {/* Where it went: you see it once the door is open. */}
            <group
                ref={(own) => {
                    refs.current.hidden = own;
                }}
                position={[LOCKER.x, 1.22, LOCKER.z + 0.12]}
                rotation-z={-0.07}
            >
                <mesh geometry={parts.frame} material={cloth} />
                <Picture street={street} of={pictures.sea} z={0.01} />
            </group>
            <group position={[LIST.x, LIST.y, LIST.z + 0.04]}>
                <Picture street={street} of={pictures.list} />
            </group>
            <group
                ref={(own) => {
                    refs.current.handle = own;
                }}
                position={[HANDLE.x, HANDLE.y - 0.05, HANDLE.z + 0.1]}
            >
                <mesh geometry={parts.handle} material={cloth} />
            </group>
            <group
                ref={(own) => {
                    refs.current.door = own;
                }}
                position={[LOCKER.x - 0.57, 0.12, LOCKER.z + 0.3]}
            >
                <mesh geometry={parts.door} material={cloth} />
                <group position={[0.57, 0.95, -0.03]} rotation-y={Math.PI}>
                    <Picture street={street} of={pictures.chalk} />
                </group>
            </group>
            <group
                ref={(own) => {
                    refs.current.soup = own;
                }}
            >
                {Array.from({ length: 9 }, (_, i) => (
                    <mesh
                        key={i}
                        geometry={parts.soup}
                        material={cloth}
                        position={[
                            TABLES[1].x - 0.3 - i * 0.78,
                            0.012 + (i % 2) * 0.004,
                            -0.32 - Math.sin(i * 1.3) * 0.16 - i * 0.035,
                        ]}
                    />
                ))}
            </group>
        </>
    );
}

/** He is very slow. */
export function Pebble({ street }: Props) {
    const [parts] = useState(buildPebble);
    const root = useRef<Group>(null);
    const head = useRef<Mesh>(null);
    const legs = useRef<(Mesh | null)[]>([]);
    const last = useRef({ x: 0, stride: 0 });
    useFrame(({ clock }) => {
        if (!root.current || !head.current) return;
        const { pebble, box = 'shut' } = street.run.train;
        const at = pebble ?? {
            x: BOX.x,
            z: BOX.z + 0.02,
            y: BOX.y + 0.05,
            face: 0.4,
        };
        root.current.visible = !!pebble || box === 'shut';
        const time = street.calm ? 0 : clock.elapsedTime;
        last.current.stride +=
            Math.min(0.1, Math.abs(at.x - last.current.x)) * 18;
        last.current.x = at.x;
        root.current.position.set(at.x, at.y ?? 0.01, at.z);
        root.current.rotation.y = MathUtils.lerp(
            root.current.rotation.y,
            at.face,
            0.2,
        );
        head.current.position.z = Math.sin(time * 1.1) * 0.015;
        legs.current.forEach((leg, i) =>
            leg?.position.setZ(
                (i < 2 ? 0.1 : -0.1) +
                    Math.sin(last.current.stride + (i % 3) * 3) * 0.025,
            ),
        );
    });
    const { cloth } = street.materials;
    return (
        <group ref={root}>
            <mesh geometry={parts.body} material={cloth} />
            <mesh ref={head} geometry={parts.head} material={cloth} />
            {[0, 1, 2, 3].map((i) => (
                <mesh
                    key={i}
                    ref={(mesh) => {
                        legs.current[i] = mesh;
                    }}
                    geometry={parts.leg}
                    material={cloth}
                    position-x={i % 2 ? 0.1 : -0.1}
                />
            ))}
        </group>
    );
}

export function Train({ street }: Props) {
    return (
        <>
            <Land street={street} />
            <Dials street={street} />
            <GreatClock street={street} />
            <Glass street={street} />
            <Things street={street} />
            <Pebble street={street} />
        </>
    );
}
