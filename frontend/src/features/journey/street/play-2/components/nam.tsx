import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { Disc } from '@/features/town/components/disc';
import { drawScooter } from '../../data/parts';
import { buildNam, NAM } from '../../engine/cast';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import { BAG, GUARDED, rests } from '../data/map';
import type { NamRun } from '../engine/run';
import { guards } from '../logic/mission';

export function Nam({ street }: { street: StreetState<NamRun> }) {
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
        const { nam, you, mission, walk, ride } = run;
        const time = clock.elapsedTime;
        const { segment } = mission;
        const last = rests.at(-1)!.way.at(-1)!;
        const rides = ride !== undefined;
        const gone = rides ? walk.clock - ride : 0;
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
        street.setHead(
            'nam',
            seen
                ? {
                      x: position.x,
                      y: position.y + NAM.neck + 0.22,
                      z: position.z,
                      seen,
                  }
                : { x, y: 0, z, seen },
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
        if (jolt > lastJolt.current) droppedAt.current = walk.clock;
        lastJolt.current = jolt;
        const fall = walk.clock - droppedAt.current;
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
