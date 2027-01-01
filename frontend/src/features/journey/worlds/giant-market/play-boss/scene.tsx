import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { signTexture } from '@/features/town/engine/sign';
import type { Point } from '../../../street/chapter';
import { make } from '../../../street/engine/models';
import type { StreetState } from '../../../street/engine/state';
import { Crowd } from '../place/guests';
import { Sparks, Thing, Wand } from '../place/magic';
import { Page, PAGE_H } from '../place/page';
import { apple } from '../place/parts';
import { HallRoof } from '../place/roof';
import { Someone } from '../place/someone';
import { INK as DROPS, WARNS } from './attack';
import { ARENA, AT, PAGE, rampAt } from './map';
import * as models from './models';
import type { BossRun } from './run';
import { WORDS } from './talk';

type Props = { street: StreetState<BossRun> };
const family = () => getComputedStyle(document.body).fontFamily;
/** The same colours as on the panel. */
export const COLORS = { A: '#e0559a', B: '#f2b63a', C: '#4f8fc4' } as const;
const NAMES = ['A', 'B', 'C'] as const;
/** Enough for all that is in the air at once. */
const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** A word on a board that looks up at the camera. */
function Word({ street, text }: { street: Props['street']; text: string }) {
    const wide = 0.5 + text.length * 0.17;
    const [map] = useState(() =>
        signTexture(text, wide / 0.52, family(), '#fffdf6', '#351d2d'),
    );
    const [tile] = useState(() => models.buildTile(wide));
    useEffect(() => () => map.dispose(), [map]);
    return (
        <group rotation-x={-0.5} rotation-y={0}>
            <mesh geometry={tile} material={street.materials.cloth} />
            <mesh position={[0, 0.31, 0.06]}>
                <planeGeometry args={[wide, 0.52]} />
                <meshBasicMaterial map={map} toneMapped={false} />
            </mesh>
        </group>
    );
}

/** The page itself: as high as the hall, on top of you, or gone. */
function Boss({ street }: Props) {
    const { run } = street;
    const [{ map, write }] = useState(models.paper);
    const shown = useRef<readonly string[]>(undefined);
    useEffect(() => () => map.dispose(), [map]);
    useFrame(() => {
        if (shown.current === run.lines) return;
        shown.current = run.lines;
        write(run.lines);
    });
    const k = () => Math.min(1, run.since / 0.9);
    return (
        <Page
            street={street}
            at={() => {
                const { shape, walk } = run;
                if (shape === 'page') return { ...PAGE, y: 0.1 };
                if (shape !== 'blanket') return;
                const { you } = walk;
                // From where it stands, down onto you
                return {
                    x: PAGE.x + (you.x - PAGE.x) * k(),
                    y: 0.1 + k() * 0.95,
                    z: PAGE.z + (you.z + 1.9 - PAGE.z) * k(),
                };
            }}
            size={() => (run.shape === 'blanket' ? 7 - 4 * k() : PAGE.wide)}
            lean={() => (run.shape === 'blanket' ? -1.4 * k() : -0.06)}
            look={() => run.look}
            folds={() => run.folds}
        >
            <mesh position={[0, PAGE_H / 2, 0.1]} layers={1}>
                <planeGeometry args={[1, PAGE_H]} />
                <meshBasicMaterial
                    map={map}
                    transparent
                    depthWrite={false}
                    toneMapped={false}
                />
            </mesh>
        </Page>
    );
}

/** The page as a bird: round the yard, or away with the letter. */
function Bird({ street }: Props) {
    const { run, materials } = street;
    const [{ body, wing }] = useState(models.buildBird);
    const own = useRef<Group>(null);
    const wings = useRef<(Mesh | null)[]>([]);
    useFrame(({ clock }) => {
        const group = own.current;
        if (!group) return;
        const { shape, since, chase } = run;
        const leaves = shape === 'away' && since < 3.5;
        group.visible = shape === 'bird' || leaves;
        if (!group.visible) return;
        const time = clock.elapsedTime;
        const beat = street.calm ? 0.25 : Math.sin(time * 9) * 0.55 + 0.15;
        wings.current.forEach((each, i) => {
            if (each) each.rotation.z = (i ? -1 : 1) * beat;
        });
        const grows = Math.min(1, since / 0.7);
        if (leaves) {
            group.position.set(
                PAGE.x - since * since * 1.6,
                4 + since * 1.9,
                PAGE.z + 1 - since * 1.2,
            );
            group.rotation.set(-0.3, -2.1, 0);
            group.scale.setScalar(3.4 - since * 0.5);
            return;
        }
        const { x, y, z, face } = chase?.bird ?? {
            x: PAGE.x,
            y: 3.6,
            z: PAGE.z + 3,
            face: 0,
        };
        group.position.set(
            x,
            y + (street.calm ? 0 : Math.sin(time * 4.5) * 0.12),
            z,
        );
        group.rotation.set(0, face, 0);
        group.scale.setScalar((chase ? 1.25 : 2.4) * (0.3 + 0.7 * grows));
    });
    return (
        <group ref={own} visible={false}>
            <mesh geometry={body} material={materials.cloth} />
            {[1, -1].map((side, i) => (
                <mesh
                    key={side}
                    ref={(each) => {
                        wings.current[i] = each;
                    }}
                    geometry={wing}
                    material={materials.cloth}
                    scale-x={side}
                />
            ))}
        </group>
    );
}

/** Three sheets that fly about. The one you have jumped on goes to the page, or falls. */
function Sheets({ street }: Props) {
    const { run, materials } = street;
    const [pads] = useState(() =>
        NAMES.map((name) => models.buildSheetPad(COLORS[name])),
    );
    const [maps] = useState(() =>
        NAMES.map((name) =>
            signTexture(name, 1.2, family(), '#fffdf6', COLORS[name]),
        ),
    );
    useEffect(() => () => maps.forEach((map) => map.dispose()), [maps]);
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
        const time = street.calm ? 0 : clock.elapsedTime;
        group.current?.children.forEach((child, i) => {
            const sheet = run.sheets.find(({ name }) => name === NAMES[i]);
            const on = sheet?.since ?? 0;
            child.visible = !!sheet && on < (sheet.right ? 1 : 1.2);
            if (!sheet || !child.visible) return;
            const { x, z } = sheet.at;
            if (sheet.since !== undefined && sheet.right) {
                // Up, and onto the page
                child.position.set(
                    x + (PAGE.x - x) * on,
                    0.3 + Math.sin(on * 1.57) * 3.6,
                    z + (PAGE.z - z) * on,
                );
                child.rotation.set(on * 1.4, 0, 0);
                child.scale.setScalar(1 - on * 0.3);
                return;
            }
            child.position.set(
                x,
                sheet.since === undefined
                    ? 0.3 + Math.sin(time * 2.2 + i * 2) * 0.06
                    : 0.3 - on * 0.25,
                z,
            );
            child.rotation.set(
                0.16,
                0,
                Math.sin(time * 1.6 + i) * 0.05 + on * 0.5,
            );
            child.scale.setScalar(1 - on * 0.75);
        });
    });
    return (
        <group ref={group}>
            {pads.map((pad, i) => (
                <group key={NAMES[i]} visible={false}>
                    <mesh geometry={pad} material={materials.cloth} />
                    <mesh position={[0, 0.1, 0]} rotation-x={-Math.PI / 2}>
                        <planeGeometry args={[1.3, 1.08]} />
                        <meshBasicMaterial map={maps[i]} toneMapped={false} />
                    </mesh>
                </group>
            ))}
        </group>
    );
}

/** Planes and ink. You see where they come before they do. */
function Attacks({ street }: Props) {
    const { run, materials } = street;
    const { attack } = run;
    const [plane] = useState(models.buildPlane);
    const [drop] = useState(models.buildDrop);
    const [blot] = useState(models.buildBlot);
    const long = ARENA[3] - ARENA[2];
    const middle = (ARENA[2] + ARENA[3]) / 2;
    const [written] = useState(() => models.buildWritten(long));
    const lanes = useRef<(Mesh | null)[]>([]);
    const quiet = useRef<(Mesh | null)[]>([]);
    const own = <T extends { n: number }>(list: readonly T[], slot: number) =>
        list.find(({ n }) => n % SLOTS.length === slot);
    useFrame(({ clock }) => {
        lanes.current.forEach((lane, i) => {
            if (!lane) return;
            const mine = own(attack.planes, i);
            lane.visible = !!mine && mine.since < WARNS + 0.9;
            if (!mine) return;
            lane.position.x = mine.x;
            (lane.material as MeshBasicMaterial).opacity = street.calm
                ? 0.4
                : 0.28 + Math.sin(clock.elapsedTime * 14) * 0.14;
        });
        quiet.current.forEach((strip, i) => {
            if (!strip) return;
            const mine = attack.strips[i];
            strip.visible = !!attack.kind && !!mine && i < attack.quiet;
            if (!mine) return;
            strip.position.x = (mine[0] + mine[1]) / 2;
            strip.scale.x = mine[1] - mine[0];
        });
    });
    return (
        <>
            {[0, 1, 2, 3].map((i) => (
                <mesh
                    key={i}
                    ref={(each) => {
                        quiet.current[i] = each;
                    }}
                    geometry={written}
                    material={materials.cloth}
                    position-z={middle}
                    visible={false}
                />
            ))}
            {SLOTS.map((slot) => (
                <group key={slot}>
                    <mesh
                        ref={(each) => {
                            lanes.current[slot] = each;
                        }}
                        rotation-x={-Math.PI / 2}
                        position={[0, 0.06, middle]}
                        layers={1}
                        visible={false}
                    >
                        <planeGeometry args={[0.95, long + 1.6]} />
                        <meshBasicMaterial
                            color="#b3261e"
                            transparent
                            depthWrite={false}
                        />
                    </mesh>
                    <Thing
                        street={street}
                        shade={0.45}
                        at={() => {
                            const mine = own(attack.planes, slot);
                            if (!mine) return;
                            // High up first, and then down on you
                            const flies = Math.max(0, mine.since - WARNS);
                            return {
                                x: mine.x,
                                y: 0.55 + Math.max(0, 1 - flies * 3) * 3.4,
                                z: mine.z,
                            };
                        }}
                    >
                        <mesh geometry={plane} material={materials.cloth} />
                    </Thing>
                    <Thing
                        street={street}
                        shade={0.7}
                        at={() => {
                            const mine = own(attack.blots, slot);
                            const { warns, falls } = DROPS;
                            if (!mine || mine.since > warns + falls) return;
                            const k = Math.max(0, mine.since - warns) / falls;
                            return {
                                x: mine.x,
                                y: 0.3 + (1 - k * k) * 5,
                                z: mine.z,
                            };
                        }}
                    >
                        <mesh geometry={drop} material={materials.cloth} />
                    </Thing>
                    <Thing
                        street={street}
                        at={() => {
                            const mine = own(attack.blots, slot);
                            const { warns, falls, lies } = DROPS;
                            return mine &&
                                mine.since > warns + falls &&
                                mine.since < warns + falls + lies - 0.3
                                ? { x: mine.x, y: slot * 0.002, z: mine.z }
                                : undefined;
                        }}
                    >
                        <mesh geometry={blot} material={materials.cloth} />
                    </Thing>
                </group>
            ))}
        </>
    );
}

/** Your shield goes round you. */
function Erasers({ street }: Props) {
    const { run, materials } = street;
    const [eraser] = useState(models.buildEraser);
    return [0, 1, 2].map((i) => (
        <Thing
            key={i}
            street={street}
            turn={() => i * 2.1 + (street.calm ? 0 : run.walk.clock * 2)}
            at={() => {
                if (!run.shield || i >= run.erasers) return;
                const { x, y, z, air } = run.walk.you;
                const a = i * 2.1 + (street.calm ? 0 : run.walk.clock * 2);
                return {
                    x: x + Math.sin(a) * 0.72,
                    y: y + air + 0.55,
                    z: z + Math.cos(a) * 0.72,
                };
            }}
        >
            <mesh geometry={eraser} material={materials.cloth} />
        </Thing>
    ));
}

/** Words on the ground, in your paws, in the air, and behind a bird. */
function Words({ street }: Props) {
    const { run } = street;
    const [gaps] = useState(() => [
        'bigger',
        'more big',
        'biggest',
        'much',
        'many',
        'few',
        'enough',
        'too',
        'as',
        'than',
        'so',
    ]);
    const bob = (n: number) =>
        street.calm ? 0 : Math.sin(run.walk.clock * 3 + n) * 0.05;
    return (
        <>
            {gaps.map((text, n) => (
                <Thing
                    key={text}
                    street={street}
                    turn={() => 0.22}
                    size={() => (run.carried?.word === text ? 0.8 : 1.15)}
                    at={(): Point | undefined => {
                        const { thrown, carried, pieces, walk } = run;
                        if (thrown?.word === text) {
                            const k = Math.min(1, thrown.since / 0.6);
                            const { from } = thrown;
                            return {
                                x: from.x + (PAGE.x - from.x) * k,
                                y: 1.2 + Math.sin(k * 2.2) * 3.4,
                                z: from.z + (PAGE.z - from.z) * k,
                            };
                        }
                        const { x, y, z, air } = walk.you;
                        if (carried?.word === text)
                            return { x, y: y + air + 1.25, z };
                        const piece = pieces.find(
                            ({ word, gone }) => word === text && !gone,
                        );
                        return piece && { ...piece, y: 0.12 + bob(n) };
                    }}
                >
                    <Word street={street} text={text} />
                </Thing>
            ))}
            {WORDS.map((text, n) => (
                <Thing
                    key={text}
                    street={street}
                    turn={() => 0.22}
                    size={() => 1.2}
                    at={() => {
                        const mine = run.chase?.words.find(
                            ({ word }) => word === text,
                        );
                        if (!mine) return;
                        const { x, z, slips = 0, since } = mine;
                        const falls = Math.max(0, 1 - since * 2) * 1.6;
                        return {
                            x: x + Math.sin(slips * 9) * slips,
                            y:
                                rampAt(x, z) +
                                0.15 +
                                bob(n) +
                                falls +
                                slips * 2.4,
                            z,
                        };
                    }}
                >
                    <Word street={street} text={text} />
                </Thing>
            ))}
        </>
    );
}

/** Two halves, until there is a string for them. */
export function Held({ street }: Props) {
    const halves = useRef<Group>(null);
    const whole = useRef<Group>(null);
    const [string] = useState(models.buildString);
    useFrame(() => {
        if (halves.current) halves.current.visible = !street.run.tied;
        if (whole.current) whole.current.visible = street.run.tied;
    });
    return (
        <>
            <group ref={halves}>
                <group position={[0.06, 0, 0]}>
                    <Wand street={street} half="yellow" />
                </group>
                <group position={[-0.16, 0.12, 0]}>
                    <Wand street={street} half="blue" />
                </group>
            </group>
            <group ref={whole} visible={false} scale={1.5}>
                <Wand street={street} />
                <mesh
                    geometry={string}
                    material={street.materials.bright}
                    rotation-z={-0.5}
                />
            </group>
        </>
    );
}

export function Scene({ street }: Props) {
    const { run, materials } = street;
    const { people, guests } = run;
    const [envelope] = useState(models.buildEnvelope);
    const [fruit] = useState(() => make((b) => apple(b, 0, 0, 0, 2.2)));
    return (
        <>
            {(['na', 'nga', 'long', 'phuc'] as const).map((who) => (
                <Someone
                    key={who}
                    street={street}
                    who={who}
                    at={() => people.at(who)}
                    mood={() => people.moods[who]}
                />
            ))}
            <Crowd street={street} guests={() => guests} count={9} />
            <Boss street={street} />
            <Bird street={street} />
            <Sheets street={street} />
            <Attacks street={street} />
            <Erasers street={street} />
            <Words street={street} />
            <HallRoof street={street} height={() => run.roof} light={() => 1} />
            <Thing
                street={street}
                at={() => ({ ...AT.apple, y: 0 })}
                size={() => run.apple}
                shade={1}
            >
                <mesh geometry={fruit} material={materials.cloth} />
            </Thing>
            <Thing
                street={street}
                shade={0.6}
                turn={() => 0.3 + Math.max(0, 1.6 - run.fell) * 3}
                at={() => {
                    const { post, fell } = run;
                    if (post !== 'falls' && post !== 'lies') return;
                    const k = Math.max(0, 1 - fell / 1.6);
                    return {
                        x: AT.envelope.x + Math.sin(k * 9) * k * 1.4,
                        y: 0.14 + k * 6,
                        z: AT.envelope.z,
                    };
                }}
            >
                <mesh
                    geometry={envelope}
                    material={materials.cloth}
                    rotation-x={0.35}
                />
            </Thing>
            <Sparks
                street={street}
                at={() => run.magic}
                since={() => run.magic?.since ?? 9}
            />
        </>
    );
}
