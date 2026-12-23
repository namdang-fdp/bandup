import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MathUtils, Vector3, type Group, type Mesh } from 'three';
import { buildBody, HIP, MAGGIE, SHOULDER } from '../engine/body';
import { buildCat } from '../engine/cat';
import { hear, REACH, SILENT } from '../engine/hearing';
import {
    createCat,
    createMaggie,
    WAVE,
    wrap,
    type Nap,
} from '../engine/neighbours';
import { SHADE } from '../engine/player';
import type { Mood } from '../engine/sky';
import type { TownState } from '../engine/town';
import { inSight } from '../engine/view';
import { alley } from '../maps/alley';
import { Disc } from './disc';

/** She is taller than you. */
const SCALE = 1.13;
const spot = alley.uses.find(
    (use) => use.kind === 'stand' && use.name === 'maggie',
)!;
const ground = alley.groundAt(spot.x, spot.z);
/** Her middle, which is what the camera could back into. */
const middle = new Vector3(spot.x, ground + 0.9, spot.z);

/** Comes after the player, like everything that looks at the camera. */
export function Maggie({ town }: { town: TownState }) {
    const [body] = useState(() => buildBody(MAGGIE));
    const [maggie] = useState(() => createMaggie(spot, town.calm));
    const root = useRef<Group>(null);
    const head = useRef<Group>(null);
    const arm = useRef<Group>(null);
    /** From 0, hanging down, to 1, up in the air. */
    const raised = useRef(0);

    useFrame(({ camera, clock }, dt) => {
        if (!root.current || !head.current || !arm.current) return;
        const { calm, place, player } = town;
        const you = place.room ? undefined : player;
        const { turn, wave } = maggie.step(dt, you);
        const goal = wave === undefined ? 0 : 1;
        const k = calm ? 1 : 1 - Math.exp(-10 * dt);
        raised.current += (goal - raised.current) * k;

        const sway = calm ? 0 : Math.sin(clock.elapsedTime * 0.9) * 0.03;
        // Whole swings, so the hand is in the middle when it goes down.
        const shake = Math.sin(((wave ?? 0) / WAVE) * Math.PI * 7) * 0.35;
        root.current.rotation.y = spot.face + turn * 0.55;
        head.current.rotation.set(0, turn * 0.45, sway);
        arm.current.rotation.z = 0.2 + raised.current * (2.3 + shake);
        root.current.visible = camera.position.distanceTo(middle) > 0.9;
    });

    const { toon } = town.materials;
    return (
        <group ref={root} position={[spot.x, ground, spot.z]} scale={SCALE}>
            <mesh geometry={body.torso} material={toon} receiveShadow />
            <group ref={head} position-y={0.84}>
                <mesh geometry={body.head} material={toon} receiveShadow />
            </group>
            {[-1, 1].map((side) => (
                <mesh
                    key={side}
                    geometry={body.leg}
                    material={toon}
                    position={[side * 0.095, HIP, 0]}
                    receiveShadow
                />
            ))}
            <group position={[-0.19, SHOULDER, 0]} rotation={[-0.95, 0, 0.12]}>
                <mesh geometry={body.arm} material={toon} receiveShadow />
                <mesh geometry={body.book} material={toon} receiveShadow />
            </group>
            <group ref={arm} position={[0.19, SHOULDER, 0]}>
                <mesh geometry={body.arm} material={toon} receiveShadow />
            </group>
            <Disc position-y={SHADE} scale={1.3} />
        </group>
    );
}

const naps = alley.uses.filter((use) => use.kind === 'nap');
const middleOf = ({ x, z, height }: Nap) => new Vector3(x, height + 0.2, z);

export function Cat({ town, mood }: { town: TownState; mood: Mood }) {
    const [shapes] = useState(buildCat);
    const [cat] = useState(() => createCat(naps, town.calm));
    const root = useRef<Group>(null);
    const body = useRef<Mesh>(null);
    const head = useRef<Group>(null);
    const shut = useRef<Mesh>(null);
    const open = useRef<Mesh>(null);

    useFrame(({ camera, clock }, dt) => {
        if (!root.current || !body.current || !head.current) return;
        if (!shut.current || !open.current) return;
        const { calm, controls, place, player, sound } = town;
        const { at, near, up, meow } = cat.step(
            dt,
            mood,
            (nap) => inSight(camera, place, middleOf(nap)),
            place.room ? undefined : player,
        );
        const { yaw } = controls.look;
        sound.hear('cat', near ? hear(at, REACH.cat, player, yaw) : SILENT);
        if (meow) sound.meow();
        root.current.position.set(at.x, at.height, at.z);
        // It is built looking towards +x.
        root.current.rotation.y = at.face - Math.PI / 2;
        root.current.visible = camera.position.distanceTo(middleOf(at)) > 0.6;
        const breath = Math.sin(clock.elapsedTime * 1.6) * 0.025;
        body.current.scale.y = calm ? 1 : 1 + breath;
        const way = Math.atan2(player.x - at.x, player.z - at.z) - at.face;
        const look = MathUtils.clamp(wrap(way), -1.1, 1.1);
        head.current.position.y = 0.2 + up * 0.13;
        head.current.rotation.set((1 - up) * 0.35, up * look, 0);
        open.current.visible = up > 0.5;
        shut.current.visible = !open.current.visible;
    });

    const { toon } = town.materials;
    return (
        <group ref={root}>
            <mesh
                ref={body}
                geometry={shapes.body}
                material={toon}
                receiveShadow
            />
            <mesh geometry={shapes.paws} material={toon} receiveShadow />
            <mesh geometry={shapes.tail} material={toon} receiveShadow />
            <group ref={head} position={[0.3, 0.2, 0.05]}>
                <mesh geometry={shapes.head} material={toon} receiveShadow />
                <mesh ref={shut} geometry={shapes.shut} material={toon} />
                <mesh ref={open} geometry={shapes.open} material={toon} />
            </group>
        </group>
    );
}
