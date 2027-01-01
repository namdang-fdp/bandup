import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { Vector3, type Group, type Mesh, type PerspectiveCamera } from 'three';
import { Disc } from '@/features/town/components/disc';
import { ease } from '@/features/town/engine/player';
import type { ItemId } from '../play-2/data/mission';
import { BAG, GUARDED, rests } from '../play-2/data/map';
import { guards } from '../play-2/logic/mission';
import { BU, buildBu, buildItems, buildNam, make, NAM } from '../engine/models';
import { VIEW } from '../engine/camera';
import { Picture } from '../play-2/components/details';
import type { StreetState } from '../engine/state';
import { drawScooter } from '../data/parts';

const STILL = { x: 0, z: 0, run: false, jump: false, use: false };

type ActorProps = {
    street: StreetState;
    /** What Bu looks at right now. */
    holds?: ItemId;
};

/** Moves everything on, then the camera. The rest looks at where they are now. */
export function Actors({ street, holds }: ActorProps) {
    const canvas = useThree(({ gl }) => gl.domElement);
    const { run, controls } = street;
    useEffect(() => controls.connect(canvas), [controls, canvas]);
    useFrame(({ camera, size }, dt) => {
        const input = controls.read();
        if (!street.paused)
            run.step(
                street.scene === 'play'
                    ? { ...input, hold: controls.holds('KeyE') }
                    : STILL,
                // The moment he finds you
                dt * (run.slow && !street.calm ? 0.35 : 1),
            );
        const there = street.camera.follow(
            camera as PerspectiveCamera,
            run,
            controls.look.zoom,
            street.scene,
            dt,
            street.theatre,
        );
        if (there) street.play();
        camera.updateMatrixWorld();
        const at = new Vector3();
        street.setProject(({ x, y, z }) => {
            at.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
            const deep = -at.z;
            if (deep <= 0) return;
            at.applyMatrix4(camera.projectionMatrix);
            return {
                metre:
                    (camera.projectionMatrix.elements[5] * size.height) /
                    2 /
                    deep,
                x: ((at.x + 1) / 2) * size.width,
                y: ((1 - at.y) / 2) * size.height,
            };
        });
    });
    return (
        <>
            <Bu street={street} holds={holds} />
            <Nam street={street} />
        </>
    );
}

function Bu({ street, holds }: ActorProps) {
    const { run, materials, calm } = street;
    const [parts] = useState(buildBu);
    const [items] = useState(buildItems);
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const limbs = useRef<(Group | null)[]>([]);
    const ears = useRef<(Mesh | null)[]>([]);
    const smile = useRef<Mesh>(null);
    const gasp = useRef<Mesh>(null);
    const torch = useRef<Mesh>(null);
    const sheet = useRef<Mesh>(null);
    const item = useRef<Mesh>(null);
    const shadow = useRef<Mesh>(null);
    const flop = useRef(0);
    const lift = useRef(0);
    const turn = useRef(0);

    useFrame(({ clock }, dt) => {
        if (!root.current || !rig.current || !head.current) return;
        const { x, y, z, air, face, stride, pace, speed, rise } = run.you;
        const time = clock.elapsedTime;
        const mood = street.mood();
        const fast = speed > 3.2;
        const swing = Math.sin(stride) * pace * (fast ? 1.1 : 0.7);
        const idle = calm ? 0 : 1 - pace;

        root.current.position.set(x, y + air, z);
        // Shows what it holds to the camera, and itself.
        const { nam } = run;
        const toNam = Math.atan2(nam.x - x, nam.z - z);
        const aim = holds
            ? VIEW.yaw + clampTo(wrapTo(toNam - VIEW.yaw), 0.6)
            : face;
        turn.current += wrapTo(aim - turn.current) * ease(holds ? 12 : 40, dt);
        root.current.rotation.y = turn.current;
        // Hops more than it walks
        rig.current.position.y =
            Math.abs(Math.cos(stride)) * (fast ? 0.1 : 0.055) * pace;
        rig.current.rotation.x = pace * (fast ? 0.24 : 0.08);
        const squash = air > 0 ? 0.07 * Math.sign(rise) : 0;
        rig.current.scale.set(
            1 - squash / 2,
            1 + squash + Math.sin(time * 2.4) * 0.018 * idle,
            1 - squash / 2,
        );

        lift.current +=
            ((holds ? 1 : 0) - lift.current) * (calm ? 1 : ease(12, dt));
        const up = lift.current;
        const [left, right, legLeft, legRight] = limbs.current;
        const surprised = mood === 'surprised';
        left?.rotation.set(
            -swing * 0.9 - up * 2.75 - air * 3,
            0,
            -0.35 + up * 0.2 - air - (surprised ? 1.2 : 0),
        );
        right?.rotation.set(
            swing * 0.9 - up * 2.75 - air * 3,
            0,
            0.35 - up * 0.2 + air + (surprised ? 1.2 : 0),
        );
        if (run.torch && !up) right?.rotation.set(-1.25, 0, 0.1);
        if (run.searching) {
            // Both paws in it
            const dig = calm ? 0 : Math.sin(time * 19) * 0.35;
            left?.rotation.set(-1.5 + dig, 0, 0.15);
            right?.rotation.set(-1.5 - dig, 0, -0.15);
        }
        // A paw to the chin
        if (mood === 'thinks') left?.rotation.set(-2.1, 0.5, 0.35);
        legLeft?.rotation.set(air ? 0.7 : swing, 0, 0);
        legRight?.rotation.set(air ? -0.5 : -swing, 0, 0);

        // Ears come after the body does.
        const want =
            pace * (fast ? -0.95 : -0.3) + (air > 0 ? rise * -0.16 : 0);
        flop.current += (want - flop.current) * ease(9, dt);
        ears.current.forEach((ear, i) => {
            const side = i ? 1 : -1;
            ear?.rotation.set(
                flop.current + Math.sin(stride * 2 + i) * 0.1 * pace,
                0,
                side * -(surprised ? 0.02 : 0.12) +
                    Math.sin(time * 1.7 + i * 2) * 0.04 * idle,
            );
        });
        head.current.rotation.set(
            up * -0.12,
            mood === 'thinks'
                ? 0
                : Math.sin(time * 0.7) * 0.18 * idle * (1 - up),
            mood === 'thinks' ? 0.16 : Math.sin(stride) * 0.05 * pace,
        );
        if (smile.current) smile.current.visible = !surprised;
        if (gasp.current) gasp.current.visible = surprised;
        if (torch.current) torch.current.visible = run.torch && !holds;
        if (sheet.current) sheet.current.visible = run.covered > 0;
        if (item.current) {
            item.current.visible = up > 0.05;
            item.current.scale.setScalar(Math.max(0.01, up * 1.7));
            item.current.rotation.y =
                VIEW.yaw -
                turn.current +
                (calm ? 0 : Math.sin(time * 1.6) * 0.25);
        }
        shadow.current?.position.set(x, y + 0.02, z);
        shadow.current?.scale.setScalar(1 - Math.min(0.5, air));
    });

    const white = materials.fur;
    return (
        <>
            <group ref={root}>
                <group ref={rig} scale={1}>
                    <mesh geometry={parts.body} material={white} />
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(limb) => {
                                limbs.current[i] = limb;
                            }}
                            position={[side * 0.18, BU.arm, 0]}
                        >
                            <mesh geometry={parts.arm} material={white} />
                            {side > 0 && (
                                <mesh
                                    ref={torch}
                                    geometry={parts.torch}
                                    material={white}
                                    position={[0, -0.22, 0.02]}
                                    rotation-x={1.25}
                                />
                            )}
                        </group>
                    ))}
                    {[-1, 1].map((side, i) => (
                        <group
                            key={side}
                            ref={(limb) => {
                                limbs.current[i + 2] = limb;
                            }}
                            position={[side * 0.095, BU.hip, 0]}
                        >
                            <mesh geometry={parts.leg} material={white} />
                        </group>
                    ))}
                    <group ref={head} position-y={BU.neck}>
                        <mesh geometry={parts.head} material={white} />
                        <mesh
                            ref={smile}
                            geometry={parts.smile}
                            material={white}
                        />
                        <mesh
                            ref={gasp}
                            geometry={parts.gasp}
                            material={white}
                        />
                        {parts.ears.map((ear, i) => (
                            <mesh
                                key={ear.id}
                                ref={(mesh) => {
                                    ears.current[i] = mesh;
                                }}
                                geometry={ear}
                                material={white}
                                position={[i ? 0.13 : -0.13, BU.ear - 0.04, 0]}
                            />
                        ))}
                        <mesh
                            ref={sheet}
                            geometry={parts.sheet}
                            material={white}
                        />
                    </group>
                    <mesh
                        ref={item}
                        geometry={items[holds ?? 'clock']}
                        material={white}
                        position={[0, 1.72, 0.12]}
                        visible={false}
                    >
                        {(holds === 'clock' ||
                            holds === 'map' ||
                            holds === 'phone') && (
                            <Picture street={street} of={holds} />
                        )}
                    </mesh>
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}

function Nam({ street }: { street: StreetState }) {
    const { run, materials, calm } = street;
    const [parts] = useState(buildNam);
    const [bike] = useState(() =>
        make((b) => drawScooter({ inked: b }, '#1d9a90')),
    );
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const head = useRef<Group>(null);
    const bag = useRef<Group>(null);
    const parcel = useRef<Mesh>(null);
    const ribbon = useRef<Mesh>(null);
    const lastJolt = useRef(0);
    const droppedAt = useRef(-Infinity);
    const scooter = useRef<Group>(null);
    const limbs = useRef<(Mesh | null)[]>([]);
    const faces = useRef<(Mesh | null)[]>([]);
    const shadow = useRef<Mesh>(null);

    useFrame(({ clock }) => {
        if (!root.current || !rig.current || !head.current) return;
        if (!bag.current || !scooter.current) return;
        const { nam, you, mission } = run;
        const time = clock.elapsedTime;
        const { segment } = mission;
        const last = rests.at(-1)!.way.at(-1)!;
        const rides = street.ride !== undefined;
        const gone = rides ? run.clock - street.ride! : 0;
        // Away from the theatre, past the camera
        const far = rides ? Math.max(0, gone - 0.5) ** 2 * 3.2 : 0;
        const parked = { x: last.x + 1.7, z: last.z + 1.25 };
        const lane = Math.min(1, far / 5) * -1.6;
        scooter.current.position.set(parked.x - far, 0, parked.z + lane);
        scooter.current.rotation.y = Math.PI;
        scooter.current.visible =
            far < 34 && (segment === 'done' || mission.fork > 2);
        const seat = rides && gone > 0.35;

        const { x, z, air, stride, pace, mood, jolt } = nam;
        const seen = nam.there && far < 34;
        root.current.visible = seen;
        const swing = Math.sin(stride) * pace * (nam.run ? 1.05 : 0.6);
        if (seat) {
            const hop = Math.min(1, (gone - 0.35) / 0.3);
            root.current.position.set(
                x + (parked.x + 0.3 - x) * hop - far,
                0.38 * hop + (calm ? 0 : Math.sin(hop * Math.PI) * 0.4),
                z + (parked.z - z) * hop + lane,
            );
            root.current.rotation.y = -Math.PI / 2;
        } else {
            root.current.position.set(x, 0.01 + air, z);
            root.current.rotation.y = nam.face;
        }
        const { position } = root.current;
        street.setNamHead(
            seen
                ? {
                      x: position.x,
                      y: position.y + NAM.neck + 0.22,
                      z: position.z,
                  }
                : undefined,
        );
        const jump = jolt > 0 && !calm ? Math.sin((jolt / 0.6) * Math.PI) : 0;
        const shiver =
            mood === 'nervous' && !calm ? Math.sin(time * 34) * 0.012 : 0;
        rig.current.position.set(
            shiver,
            Math.abs(Math.cos(stride)) * 0.05 * pace + jump * 0.12,
            0,
        );
        rig.current.rotation.x = nam.run ? pace * 0.22 : 0;
        // Out of breath
        const pants = nam.waits && segment !== 'shop' && !seat;
        rig.current.scale.y =
            1 +
            Math.sin(time * (pants ? 9 : 2)) *
                (pants ? 0.025 : 0.01) *
                (calm ? 0 : 1);

        const works = segment !== 'chase' && segment !== 'done';
        const { phase } = run.watch;
        const still = nam.listens <= 0 && !run.asking;
        const labours = works && still && phase === 'work' && pace < 0.2;
        // Your question hits him, and he lets go of what he holds.
        if (jolt > lastJolt.current) droppedAt.current = run.clock;
        lastJolt.current = jolt;
        const fall = run.clock - droppedAt.current;
        const dropped = works && fall < 2.8;
        const carries =
            works &&
            !guards(mission) &&
            !dropped &&
            (phase === 'walk' || !still);
        const [armLeft, armRight, legLeft, legRight] = limbs.current;
        const reach = carries ? -1.15 : 0;
        armLeft?.rotation.set(
            reach || -swing * 0.9 - jump * 2,
            0,
            carries ? 0.25 : -0.14 - jump,
        );
        armRight?.rotation.set(
            reach || swing * 0.9 - jump * 2,
            0,
            carries ? -0.25 : 0.14 + jump,
        );
        if (mood === 'cross' && !carries && pace < 0.2) {
            // Arms folded
            armLeft?.rotation.set(-0.95, 0.4, 0.75);
            armRight?.rotation.set(-0.95, -0.4, -0.75);
        }
        if (labours) {
            // Up to the shelf, or down on the counter
            const high = run.watch.post === 'shelf' ? -2.3 : -1;
            const busy = calm ? 0 : Math.sin(time * 5) * 0.25;
            armLeft?.rotation.set(high + busy, 0, 0.12);
            armRight?.rotation.set(high - busy, 0, -0.12);
        }
        if (seat) {
            armLeft?.rotation.set(-1.2, 0, 0);
            armRight?.rotation.set(-1.2, 0, 0);
        }
        legLeft?.rotation.set(seat ? -1.2 : air ? 0.6 : swing, 0, 0);
        legRight?.rotation.set(seat ? -1.2 : air ? -0.6 : -swing, 0, 0);
        if (parcel.current) {
            const down = dropped ? Math.min(1, fall / 0.3) : 0;
            parcel.current.visible = carries || dropped;
            parcel.current.position.set(
                0,
                0.7 - 0.56 * down * down,
                0.36 + 0.22 * down,
            );
            parcel.current.rotation.z = down * 0.25;
        }

        // On the floor of the shop, then on his back
        const worn = !works;
        if (worn) {
            const sin = Math.sin(root.current.rotation.y);
            const cos = Math.cos(root.current.rotation.y);
            const back = 0.3;
            bag.current.position.set(
                root.current.position.x - sin * back,
                root.current.position.y + 0.8,
                root.current.position.z - cos * back,
            );
            bag.current.rotation.y = root.current.rotation.y;
        } else {
            const spot = guards(mission) ? GUARDED : BAG;
            const shakes =
                run.searching === 'ribbon' && !calm
                    ? Math.sin(time * 40) * 0.02
                    : 0;
            bag.current.position.set(spot.x + shakes, 0.24, spot.z);
            bag.current.rotation.y = Math.PI + 0.4;
        }
        bag.current.visible = root.current.visible;
        // Nobody sees it before you open the bag.
        if (ribbon.current)
            ribbon.current.visible = worn || run.part('ribbon') > 0.6;

        // Always an eye on the theatre at the end
        const looksAway =
            street.scene === 'end' && !seat
                ? wrapTo(Math.PI / 2 - nam.face)
                : 0;
        const toYou = Math.atan2(you.x - x, you.z - z) - nam.face;
        const glance =
            works && still && (phase === 'look' || phase === 'guard')
                ? Math.sin(time * (calm ? 0.8 : 3)) * 0.45
                : 0;
        const busyHead = labours || phase === 'lured';
        head.current.rotation.set(
            // Up a little, or the helmet hides his face from the camera.
            labours && busyHead
                ? run.watch.post === 'shelf'
                    ? -0.3
                    : 0.3
                : works && phase !== 'walk'
                  ? -0.24
                  : pants && !looksAway
                    ? 0.12
                    : 0,
            street.scene === 'end'
                ? looksAway
                : seat
                  ? 0
                  : clampTo(
                        wrapTo(toYou),
                        nam.listens > 0 || !!run.asking || phase === 'look'
                            ? 1
                            : 0,
                    ) + glance,
            0,
        );
        (['calm', 'cross', 'nervous'] as const).forEach((name, i) => {
            const face = faces.current[i];
            if (face) face.visible = mood === name;
        });
        if (shadow.current) {
            shadow.current.visible = root.current.visible && !seat;
            shadow.current.position.set(x, 0.035, z);
        }
    });

    const { cloth, bright } = materials;
    return (
        <>
            <group ref={root}>
                <group ref={rig}>
                    <mesh geometry={parts.torso} material={cloth} />
                    <group ref={head} position-y={NAM.neck}>
                        <mesh geometry={parts.head} material={cloth} />
                        {Object.values(parts.faces).map((face, i) => (
                            <mesh
                                key={face.id}
                                ref={(mesh) => {
                                    faces.current[i] = mesh;
                                }}
                                geometry={face}
                                material={cloth}
                            />
                        ))}
                    </group>
                    {[-1, 1].map((side, i) => (
                        <mesh
                            key={side}
                            ref={(limb) => {
                                limbs.current[i] = limb;
                            }}
                            geometry={parts.arm}
                            material={cloth}
                            position={[side * 0.23, NAM.arm, 0]}
                        />
                    ))}
                    {[-1, 1].map((side, i) => (
                        <mesh
                            key={side}
                            ref={(limb) => {
                                limbs.current[i + 2] = limb;
                            }}
                            geometry={parts.leg}
                            material={cloth}
                            position={[side * 0.11, NAM.hip, 0]}
                            scale-x={side}
                        />
                    ))}
                    <mesh
                        ref={parcel}
                        geometry={parts.parcel}
                        material={cloth}
                        position={[0, 0.7, 0.36]}
                    />
                </group>
            </group>
            <group ref={bag}>
                <mesh geometry={parts.bag} material={cloth} />
                <mesh
                    ref={ribbon}
                    geometry={parts.ribbon}
                    material={bright}
                    scale={1.5}
                />
            </group>
            <group ref={scooter}>
                <mesh geometry={bike} material={cloth} />
            </group>
            <Disc ref={shadow} />
        </>
    );
}

const wrapTo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clampTo = (a: number, most: number) => Math.max(-most, Math.min(most, a));
