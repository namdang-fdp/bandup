import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { Vector3, type Group } from 'three';
import { buildBody, HIP, MAGGIE, SHOULDER } from '../engine/body';
import { createMaggie, WAVE } from '../engine/neighbours';
import { SHADE } from '../engine/player';
import type { TownState } from '../engine/town';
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
