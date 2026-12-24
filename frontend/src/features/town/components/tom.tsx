import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { Euler, Quaternion, Vector3, type Group, type Mesh } from 'three';
import { buildBody, HIP, SHOULDER, TOM } from '../engine/body';
import { createGlasses } from '../engine/glass';
import { ease, SHADE } from '../engine/player';
import { RECIPES } from '../engine/story';
import type { TownState } from '../engine/town';
import { SIP, WAVE, type Guest } from '../engine/visit';
import { cafe } from '../maps/cafe';
import { Disc } from './disc';

/** A head taller than you. */
const SCALE = 1.16;
const DOWN = new Vector3(0, -1, 0);
const [menuX, menuZ] = cafe.bar!.menu;
const MENU = new Vector3(menuX, 2.1, menuZ);

/** How an arm hangs, turned around the shoulder. */
const arm = (x: number, z: number) =>
    new Quaternion().setFromEuler(new Euler(x, 0, z));

/** The free arm: it swings, waves, or points at the board. */
function freeArm(tom: Guest, swing: number, calm: boolean) {
    const { x, z, face, gesture, since } = tom;
    if (gesture === 'wave') {
        // Whole swings, so the hand is in the middle when it goes down.
        const way = calm ? 0 : Math.sin((since / WAVE) * Math.PI * 7);
        return arm(0, 2.4 + way * 0.35);
    }
    if (gesture === 'point') {
        const way = MENU.clone().sub(new Vector3(x, SHOULDER * SCALE, z));
        way.applyAxisAngle(new Vector3(0, 1, 0), -face).normalize();
        return new Quaternion().setFromUnitVectors(DOWN, way);
    }
    return arm(swing, 0.16);
}

/** The other one holds the glass, or his chin while he thinks. */
function busyArm(tom: Guest, swing: number, calm: boolean) {
    const { gesture, glass, since } = tom;
    if (gesture === 'sip') {
        const up = calm ? 1 : Math.sin(Math.min(1, since / SIP) * Math.PI);
        return arm(-1.1 - up * 0.75, 0.1 + up * 0.45);
    }
    if (glass) return arm(-1.1, 0.1);
    if (gesture === 'think') return arm(-2.15, 0.55);
    return arm(swing, -0.16);
}

/** Comes after the player, who tells him what you do. */
export function Tom({ town }: { town: TownState }) {
    const [body] = useState(() => buildBody(TOM));
    const [glasses] = useState(createGlasses);
    const root = useRef<Group>(null);
    const head = useRef<Group>(null);
    const legs = useRef<Group>(null);
    const free = useRef<Group>(null);
    const busy = useRef<Group>(null);
    const glass = useRef<Mesh>(null);

    useFrame(({ camera, clock }, dt) => {
        if (!root.current || !head.current || !legs.current) return;
        if (!free.current || !busy.current || !glass.current) return;
        const { calm, place, visit } = town;
        const tom = place.room && visit?.tom;
        root.current.visible = !!tom;
        if (!tom) return;

        const { x, z, face, turn, stride, pace, gesture, since } = tom;
        const time = calm ? 0 : clock.elapsedTime;
        const k = calm ? 1 : ease(11, dt);
        const swing = Math.sin(stride) * pace * 0.62;
        const y = place.groundAt(x, z);
        root.current.position.set(
            x,
            y + Math.abs(Math.cos(stride)) * 0.045 * pace,
            z,
        );
        root.current.rotation.y = face + turn * 0.35;
        root.current.scale.setScalar(SCALE);
        root.current.scale.y *= 1 + Math.sin(time * 2) * 0.01 * (1 - pace);

        const round = gesture === 'look' ? Math.sin(time * 0.7) * 0.8 : turn;
        // A nod now and then, and a clear one when he has decided
        const nods = calm
            ? 0
            : gesture === 'nod' && since < 1.2
              ? Math.sin((since / 1.2) * Math.PI * 4) * 0.14
              : gesture === 'look'
                ? Math.max(0, Math.sin(time * 0.9) - 0.8) * 0.7
                : 0;
        const tilt = gesture === 'think' ? 0.2 : 0;
        const now = head.current.rotation;
        now.set(
            nods + (gesture === 'sip' ? -0.12 : 0),
            now.y + (round * 0.65 - now.y) * k,
            now.z + (tilt - now.z) * k,
        );
        const [left, right] = legs.current.children;
        left.rotation.x = swing;
        right.rotation.x = -swing;
        free.current.quaternion.slerp(freeArm(tom, -swing, calm), k);
        busy.current.quaternion.slerp(busyArm(tom, swing, calm), k);

        glass.current.visible = !!tom.glass;
        if (tom.glass) glass.current.geometry = glasses(tom.glass);
        // Upright, however the arm is held. It only tips when he drinks.
        glass.current.quaternion.copy(busy.current.quaternion).invert();
        if (gesture === 'sip') glass.current.rotateX(-0.5);

        const middle = root.current.position.clone().setY(y + 1);
        // Never around the camera
        root.current.visible = camera.position.distanceTo(middle) > 0.9;
    });

    const { toon } = town.materials;
    const { torso, head: face, leg, arm } = body;
    return (
        <group ref={root} visible={false}>
            <mesh geometry={torso} material={toon} receiveShadow />
            <group ref={head} position-y={0.84}>
                <mesh geometry={face} material={toon} receiveShadow />
            </group>
            <group ref={legs}>
                {[-1, 1].map((side) => (
                    <mesh
                        key={side}
                        geometry={leg}
                        material={toon}
                        position={[side * 0.095, HIP, 0]}
                        receiveShadow
                    />
                ))}
            </group>
            <group ref={free} position={[0.19, SHOULDER, 0]}>
                <mesh geometry={arm} material={toon} receiveShadow />
            </group>
            <group ref={busy} position={[-0.19, SHOULDER, 0]}>
                <mesh geometry={arm} material={toon} receiveShadow />
                <mesh
                    ref={glass}
                    geometry={glasses(RECIPES.tea)}
                    material={toon}
                    position={[0, -0.36, 0.04]}
                />
            </group>
            <Disc position-y={SHADE} scale={1.3} />
        </group>
    );
}
