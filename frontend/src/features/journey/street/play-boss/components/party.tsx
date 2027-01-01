/** The reason for all of it: a cake, balloons, lights, and a box with a hat in it. */
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    BufferAttribute,
    Color,
    InstancedMesh,
    Object3D,
    PlaneGeometry,
    SphereGeometry,
    type BufferGeometry,
    type Group,
    type Mesh,
    type PointLight,
} from 'three';
import { createRandom } from '@/features/town/engine/random';
import { C } from '@/features/town/kit/draw';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import type { Spot } from '../../logic/spot';
import { CAKE, PRESENT, TOP, UP } from '../data/map';
import { buildBox, buildHat, buildParty, buildTin } from '../engine/models';
import type { BossRun, Event } from '../engine/run';
import { Beam } from './beam';

type Props = { street: StreetState<BossRun> };

const isOn = ({ game, finale }: BossRun) =>
    game.stage === 'done' || (game.stage === 'party' && finale.now !== 'why');
const isLit = (run: BossRun) => isOn(run) && run.finale.now !== 'dark';

/** In bunches, along the wall and at the corners of the stage. */
const BALLOONS = Array.from({ length: 26 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    // Nobody stands behind one.
    const out = i < 14 ? [7.1, 6.4, 5.6, 7.4, 4.9][i % 5] : 7.5 - (i % 2) * 0.1;
    return {
        x: 32 + side * (out - (i % 3) * 0.22),
        y: UP + 2 + ((i * 7) % 10) * 0.2,
        z: i < 14 ? -3.6 + (i % 4) * 0.35 : 1.2 + (i % 4) * 0.4,
        color: i % 5,
        slow: 1 + ((i * 3) % 7) * 0.12,
    };
});
const CANDLES = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
    x: CAKE.x + Math.sin((i / 7) * Math.PI * 2) * 0.15,
    z: CAKE.z + Math.cos((i / 7) * Math.PI * 2) * 0.15,
}));
const COLOURS = ['#ffd23e', '#e8468a', '#7ad7ff', '#8ee0a8', '#fff6e6'];

/** Bulbs on three wires over the stage. */
const buildBulbs = () =>
    make((b) => {
        for (const [z, y] of [
            [-3.4, 5.4],
            [-1.2, 5.9],
            [1.6, 6.2],
        ]) {
            const at = (k: number) =>
                [
                    24.4 + k * 15.2,
                    UP + y - Math.sin(k * Math.PI * 3) ** 2 * 0.7,
                    z,
                ] as const;
            b.tube(
                Array.from({ length: 25 }, (_, i) => at(i / 24)),
                0.018,
                C.ink,
            );
            for (let i = 1; i < 24; i++) {
                const [x, top, deep] = at(i / 24);
                b.add(new SphereGeometry(0.11, 10, 7), COLOURS[i % 5], {
                    pos: [x, top - 0.13, deep],
                });
            }
        }
    });

const PAPERS = 170;
/** Paper in the air, for as long as they cheer and a little longer. */
function Confetti({ street }: Props) {
    const mesh = useRef<InstancedMesh>(null);
    const [shape] = useState(() => new PlaneGeometry(0.1, 0.15));
    const [bits] = useState(() => {
        const random = createRandom(6);
        return Array.from({ length: PAPERS }, () => ({
            x: 24.6 + random() * 14.8,
            z: -4 + random() * 7.4,
            y: random() * 7,
            fall: 0.9 + random() * 0.9,
            turn: random() * 6,
        }));
    });
    const start = useRef<number>(undefined);
    useEffect(() => street.onDispose(() => shape.dispose()), [street, shape]);
    useFrame(({ clock }) => {
        const all = mesh.current;
        if (!all) return;
        all.visible = isLit(street.run);
        if (!all.visible) return;
        start.current ??= clock.elapsedTime;
        const time = clock.elapsedTime - start.current;
        const at = new Object3D();
        bits.forEach((bit, i) => {
            // Without motion it has all fallen already.
            const y = street.calm
                ? 0
                : Math.max(0, bit.y + 5.5 - time * bit.fall * 1.25);
            // It goes on coming, but less and less.
            const more = i < 46 && !street.calm;
            const high = more ? (bit.y + 90 - time * bit.fall * 0.7) % 7 : y;
            at.position.set(
                bit.x + (high > 0 ? Math.sin(time * 2 + bit.turn) * 0.25 : 0),
                UP + 0.03 + high,
                bit.z,
            );
            if (high > 0)
                at.rotation.set(time * 3 + bit.turn, time * 2, bit.turn);
            else at.rotation.set(-Math.PI / 2, 0, bit.turn);
            at.updateMatrix();
            all.setMatrixAt(i, at.matrix);
        });
        all.instanceMatrix.needsUpdate = true;
    });
    return (
        <instancedMesh
            ref={(all) => {
                mesh.current = all;
                if (!all || all.instanceColor) return;
                bits.forEach((_, i) =>
                    all.setColorAt(i, new Color(COLOURS[i % COLOURS.length])),
                );
            }}
            args={[shape, undefined, PAPERS]}
            layers={1}
            frustumCulled={false}
            visible={false}
        >
            <meshBasicMaterial side={2} />
        </instancedMesh>
    );
}

/** The box, its lid, the hat that flies out, and what lies at the bottom. */
function Present({ street }: Props) {
    const { run, calm } = street;
    const { cloth } = street.materials;
    const [parts] = useState(() => ({
        ...buildBox(),
        hat: buildHat(),
        tin: buildTin(),
    }));
    const flaps = useRef<(Mesh | null)[]>([]);
    const box = useRef<Group>(null);
    const hat = useRef<Group>(null);
    const tin = useRef<Mesh>(null);
    const fly = useRef(0);
    useEffect(
        () =>
            street.onDispose(() =>
                Object.values(parts).forEach((part) => part.dispose()),
            ),
        [street, parts],
    );
    useFrame(({ clock }, dt) => {
        const { game, finale, you } = run;
        if (!box.current || !hat.current || !tin.current) return;
        const time = calm ? 0 : clock.elapsedTime;
        const shut = !game.opened;
        box.current.rotation.z =
            shut && finale.unpacked > 0 && !calm
                ? Math.sin(time * 40) * 0.03
                : 0;
        flaps.current.forEach((flap, i) => {
            if (!flap) return;
            const wide = shut ? finale.unpacked * 0.35 : 2.3;
            flap.rotation.z +=
                (wide - flap.rotation.z) * (calm ? 1 : Math.min(1, dt * 9));
            flap.rotation.y = i ? Math.PI : 0;
        });
        if (shut) fly.current = 0;
        else fly.current = calm ? 1 : Math.min(1, fly.current + dt / 0.9);
        const k = fly.current;
        hat.current.visible = !shut && k < 1;
        hat.current.position.set(
            PRESENT.x + (you.x - PRESENT.x) * k,
            UP + 0.1 + Math.sin(k * Math.PI) * 1.5 + k * 0.55,
            PRESENT.z + (you.z - PRESENT.z) * k,
        );
        hat.current.rotation.y = k * Math.PI * 4;
        tin.current.visible = game.opened === 1;
    });
    return (
        <>
            <group ref={box} position={[PRESENT.x, UP, PRESENT.z]}>
                <mesh geometry={parts.box} material={cloth} />
                {[0, 1].map((i) => (
                    <mesh
                        key={i}
                        ref={(flap) => {
                            flaps.current[i] = flap;
                        }}
                        geometry={parts.flap}
                        material={cloth}
                        position={[i ? 0.28 : -0.28, 0.45, 0]}
                    />
                ))}
                <mesh
                    ref={tin}
                    geometry={parts.tin}
                    material={cloth}
                    position-y={0.38}
                />
            </group>
            <group ref={hat}>
                <mesh geometry={parts.hat} material={cloth} />
            </group>
            <Worn
                street={street}
                shape={parts.hat}
                done={() => fly.current >= 1}
            />
        </>
    );
}
/** On Bu's head, where it belongs. */
function Worn({
    street,
    shape,
    done,
}: Props & { shape: BufferGeometry; done: () => boolean }) {
    const scene = useThree((three) => three.scene);
    const [head, setHead] = useState<Object3D>();
    const hat = useRef<Mesh>(null);
    useFrame(() => {
        // Bu is drawn by the street, a moment before or after this.
        if (!head) setHead(scene.getObjectByName('bu-head'));
        if (hat.current)
            hat.current.visible = !!street.run.game.opened && done();
    });
    return (
        head &&
        createPortal(
            <mesh
                ref={hat}
                geometry={shape}
                material={street.materials.cloth}
                position={[0.02, 0.23, 0.06]}
                rotation={[-0.16, 0, 0.12]}
                scale={0.74}
                visible={false}
            />,
            head,
        )
    );
}

export function Party({ street }: Props) {
    const { run, calm } = street;
    const { cloth, bright } = street.materials;
    const [parts] = useState(buildParty);
    const [bulbs] = useState(buildBulbs);
    useEffect(
        () =>
            street.onDispose(() => {
                for (const part of Object.values(parts).flat()) part.dispose();
                bulbs.dispose();
            }),
        [street, parts, bulbs],
    );
    const all = useRef<Group>(null);
    const balloons = useRef<(Group | null)[]>([]);
    const flames = useRef<(Mesh | null)[]>([]);
    const warm = useRef<PointLight>(null);
    const rays = useRef<(Group | null)[]>([]);
    useFrame(({ clock }) => {
        if (!all.current || !warm.current) return;
        const on = isOn(run);
        all.current.visible = on;
        const time = calm ? 0 : clock.elapsedTime;
        // In the dark you see nothing but seven candles.
        warm.current.intensity = on
            ? (isLit(run) ? 16 : 5) * (1 + Math.sin(time * 11) * 0.05)
            : 0;
        if (!on) return;
        BALLOONS.forEach(({ x, y, slow }, i) => {
            const one = balloons.current[i];
            one?.position.setX(x + Math.sin(time * slow + i) * 0.09);
            one?.position.setY(y + Math.sin(time * slow * 1.4 + i * 2) * 0.07);
        });
        flames.current.forEach((flame, i) =>
            flame?.scale.set(1, 1 + Math.sin(time * 13 + i * 2) * 0.25, 1),
        );
        rays.current.forEach((ray, i) => {
            if (ray) ray.rotation.y = Math.sin(time * 0.8 + i * 1.4) * 0.35;
        });
    });
    return (
        <>
            <group ref={all} visible={false}>
                <mesh
                    geometry={parts.table}
                    material={cloth}
                    position={[CAKE.x, UP, CAKE.z]}
                />
                {CANDLES.map(({ x, z }, i) => (
                    <group key={i} position={[x, UP + 1.52, z]}>
                        <mesh geometry={parts.candle} material={bright} />
                        <mesh
                            ref={(flame) => {
                                flames.current[i] = flame;
                            }}
                            geometry={parts.flame}
                            material={bright}
                            position-y={0.17}
                        />
                    </group>
                ))}
                {BALLOONS.map(({ x, y, z, color }, i) => (
                    <group
                        key={i}
                        ref={(one) => {
                            balloons.current[i] = one;
                        }}
                        position={[x, y, z]}
                    >
                        <mesh
                            geometry={parts.balloon[color]}
                            material={cloth}
                        />
                    </group>
                ))}
                <mesh geometry={bulbs} material={bright} />
                {[27, 32, 37].map((x, i) => (
                    <group
                        key={x}
                        ref={(ray) => {
                            rays.current[i] = ray;
                        }}
                        position={[x, 0, -0.6]}
                    >
                        <Beam
                            street={street}
                            from={[(i - 1) * -2.4, 7.5, -2]}
                            r={1.5}
                            y={UP + 0.03}
                            color={['#ffb0d0', '#ffe08a', '#a8e8ff'][i]}
                            power={0.2}
                            on={() => isLit(run)}
                        />
                    </group>
                ))}
                <Present street={street} />
            </group>
            <pointLight
                ref={warm}
                position={[CAKE.x, UP + 2.8, CAKE.z + 1.6]}
                color="#ffc27a"
                intensity={0}
                distance={11}
                decay={1.1}
            />
            <Confetti street={street} />
        </>
    );
}

const DUST = 9;
const LASTS = 0.75;
/** He is gone, and only dust is left. */
export function Puffs({ street }: Props) {
    const mesh = useRef<InstancedMesh>(null);
    const now = useRef<{ at: Spot; y: number; time: number }>(undefined);
    const [shape] = useState(() => {
        const ball = new SphereGeometry(0.3, 12, 8);
        const { count } = ball.getAttribute('position');
        ball.setAttribute(
            'partId',
            new BufferAttribute(new Float32Array(count).fill(3), 1),
        );
        return ball;
    });
    useEffect(() => street.onDispose(() => shape.dispose()), [street, shape]);
    useEffect(
        () =>
            street.listen((any) => {
                const event = any as Event;
                if (event.type !== 'puff') return;
                const { fox } = street.run;
                now.current = {
                    at: event.at,
                    y: fox.y > TOP - 0.1 ? 0 : fox.y,
                    time: 0,
                };
            }),
        [street],
    );
    useFrame((_, dt) => {
        const all = mesh.current;
        if (!all) return;
        const puff = now.current;
        all.visible = !!puff && puff.time < LASTS;
        if (!puff || !all.visible) return;
        puff.time += dt;
        const k = puff.time / LASTS;
        const one = new Object3D();
        for (let i = 0; i < DUST; i++) {
            const a = (i / DUST) * Math.PI * 2;
            one.position.set(
                puff.at.x + Math.sin(a) * (0.2 + k * 0.9),
                puff.y + 0.5 + (i % 3) * 0.35 + k * 0.5,
                puff.at.z + Math.cos(a) * (0.2 + k * 0.5),
            );
            one.scale.setScalar(Math.max(0.01, Math.sin(Math.PI * k) * 1.5));
            one.updateMatrix();
            all.setMatrixAt(i, one.matrix);
        }
        all.instanceMatrix.needsUpdate = true;
    });
    return (
        <instancedMesh
            ref={mesh}
            args={[shape, undefined, DUST]}
            layers={1}
            frustumCulled={false}
            visible={false}
        >
            <meshBasicMaterial color="#e6d3f2" />
        </instancedMesh>
    );
}
