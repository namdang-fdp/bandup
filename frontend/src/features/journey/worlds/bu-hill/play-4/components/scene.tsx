import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { ease } from '@/features/town/engine/player';
import type { StreetState } from '../../../../street/engine/state';
import { Fun } from '../../place/chime';
import { Door } from '../../place/door';
import { Folk } from '../../place/folks';
import { Kiki } from '../../place/kiki';
import { inRoom } from '../../place/spots';
import { At, Cat } from '../../place/things';
import { bellOf, CART_END, HOUSE, perchOf, TRACK } from '../data/map';
import type { DoorId } from '../data/talk';
import { heightAt } from '../engine/chase';
import type { HillGame } from '../engine/run';
import { isDoor } from '../logic/game';
import { BOX, buildBell, buildCart, buildWindow } from './models';
import { Track } from './track';

type Props = { street: StreetState<HillGame> };
const DOORS: readonly DoorId[] = ['sau', 'minh', 'linh'];

/** What Muc does behind the glass. */
function CatWindow({ street }: Props) {
    const [parts] = useState(buildWindow);
    const { cat } = street.run.game;
    const { cloth } = street.materials;
    const moves = useRef<Group>(null);
    const paw = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        const own = moves.current;
        if (!own) return;
        const t = street.calm ? 0 : clock.elapsedTime;
        if (cat === 'sleep')
            own.children.forEach((each, i) =>
                each.position.set(
                    -0.3 + i * 0.13 + Math.sin(t * 1.4 + i) * 0.015,
                    0.42 + i * 0.16 + Math.sin(t * 1.2) * 0.02,
                    0.15,
                ),
            );
        if (cat === 'ball') {
            const x = 0.25 + Math.abs(Math.sin(t * 2.2)) * 0.2;
            own.position.set(
                x,
                0.12 + Math.abs(Math.sin(t * 4.4)) * 0.14,
                0.14,
            );
            own.rotation.z = -x * 9;
            if (paw.current)
                paw.current.rotation.z = 1.1 + Math.sin(t * 4.4) * 0.5;
        }
    });
    const at = inRoom(1, 4.6, 0.12, 0.88);
    const floor = at.y + 0.07;
    return (
        <>
            <group position={[at.x, at.y, at.z]}>
                <mesh geometry={parts.bay} material={cloth} />
                <group position={[0, 0.07, 0.22]}>
                    {cat === 'sleep' && (
                        <>
                            <mesh
                                geometry={parts.sleeps}
                                material={cloth}
                                scale={1.15}
                            />
                            <group ref={moves}>
                                {[0.8, 1.05, 1.3].map((size) => (
                                    <mesh
                                        key={size}
                                        geometry={parts.z}
                                        material={cloth}
                                        scale={size}
                                    />
                                ))}
                            </group>
                        </>
                    )}
                    {cat === 'eat' && (
                        <mesh
                            geometry={parts.bowl}
                            material={cloth}
                            position={[0.25, 0, 0.06]}
                            scale={1.25}
                        />
                    )}
                    {cat === 'ball' && (
                        <>
                            <group ref={moves}>
                                <mesh geometry={parts.ball} material={cloth} />
                            </group>
                            <mesh
                                ref={paw}
                                geometry={parts.paw}
                                material={cloth}
                                position={[0.05, 0.26, 0.12]}
                            />
                        </>
                    )}
                </group>
            </group>
            {cat !== 'sleep' && (
                <Cat
                    street={street}
                    at={() =>
                        cat === 'eat'
                            ? {
                                  x: at.x - 0.22,
                                  y: floor,
                                  z: at.z + 0.24,
                                  face: 1.35,
                                  act: 'eat',
                              }
                            : {
                                  x: at.x - 0.12,
                                  y: floor,
                                  z: at.z + 0.2,
                                  face: 0.75,
                                  act: 'play',
                              }
                    }
                />
            )}
        </>
    );
}

/** The cart with the last box, and Kiki on it, in it, or away with it. */
function Cart({ street }: Props) {
    const { run } = street;
    const [parts] = useState(buildCart);
    const { cloth } = street.materials;
    const cart = useRef<Group>(null);
    const box = useRef<Group>(null);
    const lid = useRef<Group>(null);
    const wheels = useRef<(Mesh | null)[]>([]);
    const gap = useRef(10);
    const lift = useRef(0);
    useFrame(({ clock }, dt) => {
        if (!cart.current || !box.current || !lid.current) return;
        const t = street.calm ? 0 : clock.elapsedTime;
        const { chase } = run;
        let turn = run.rolls * run.rolls * 2;
        cart.current.visible = true;
        if (chase) {
            // At a fork it is already around the corner: you have to listen.
            const hides =
                chase.item?.kind === 'fork' &&
                (chase.asks || chase.s < chase.item.at + 3);
            gap.current +=
                ((hides ? 44 : chase.gap) - gap.current) *
                ease(hides ? 1.5 : 1.1, dt);
            const s = chase.s + gap.current;
            cart.current.visible = gap.current < 27;
            const x = Math.sin(s * 0.11) * 1.5;
            cart.current.position.set(
                TRACK.x + x,
                TRACK.y + heightAt(s) + Math.abs(Math.sin(t * 15)) * 0.05,
                TRACK.z - s,
            );
            cart.current.rotation.set(
                0,
                Math.PI - Math.cos(s * 0.11) * 0.2,
                Math.sin(t * 13) * 0.03,
            );
            turn = s * 3;
        } else {
            const { x, y, z, face } = run.cart;
            cart.current.position.set(x, y, z);
            cart.current.rotation.set(0, face, 0);
            gap.current = 10;
        }
        wheels.current.forEach((wheel) => {
            if (wheel) wheel.rotation.x = turn;
        });
        const up = run.height;
        box.current.position.set(0, BOX.y + up, 0);
        box.current.rotation.z = up ? Math.sin(t * 5) * 0.08 : 0;
        // The lid: on your lap at first, over its head later. It lifts to speak.
        const inside = run.isHiding;
        const open = inside ? (street.speaks('kiki') ? 1 : 0) : 0;
        lift.current +=
            (open - lift.current) * (street.calm ? 1 : ease(10, dt));
        const shakes =
            inside && !open && !street.calm
                ? Math.sin(t * 22) * 0.012 * (Math.sin(t * 1.3) > 0.4 ? 1 : 0)
                : 0;
        lid.current.position.set(shakes, BOX.h + lift.current * 0.5, 0);
        lid.current.rotation.z = lift.current * 0.14;
    });
    return (
        <>
            <group ref={cart}>
                <mesh geometry={parts.tray} material={cloth} castShadow />
                {[
                    [-0.62, 0.45],
                    [0.62, 0.45],
                    [-0.62, -0.45],
                    [0.62, -0.45],
                ].map(([x, z], i) => (
                    <mesh
                        key={`${x},${z}`}
                        ref={(mesh) => {
                            wheels.current[i] = mesh;
                        }}
                        geometry={parts.wheel}
                        material={cloth}
                        position={[x, 0.3, z]}
                    />
                ))}
                <group ref={box}>
                    <mesh geometry={parts.box} material={cloth} castShadow />
                    <group ref={lid}>
                        <mesh geometry={parts.lid} material={cloth} />
                    </group>
                </group>
            </group>
            <Kiki
                street={street}
                at={() => {
                    const { game, chase, fly } = run;
                    const t = street.calm ? 0 : run.walk.clock;
                    if (isDoor(game.stage) && !run.showsTop) {
                        const calls = run.parrots;
                        return {
                            ...perchOf(game.stage),
                            face: 0.25,
                            size: 0.95,
                            crest: calls ? 1 : 0.35,
                            flap: calls,
                            tilt: Math.sin(t * 1.5) * 0.25,
                        };
                    }
                    const own = cart.current;
                    if (!own || !own.visible) return undefined;
                    const { x, y, z } = own.position;
                    if (run.isHiding) {
                        if (lift.current < 0.06) return undefined;
                        return {
                            x,
                            y: y + BOX.y + lift.current * 0.5 - 0.28,
                            z,
                            face: CART_END.face + 0.6,
                            size: 1.25,
                            crest: 0.8,
                        };
                    }
                    if (fly !== undefined && run.height > 16) return undefined;
                    if (fly !== undefined)
                        return {
                            x,
                            y: y + BOX.y + BOX.h + run.height + 0.05,
                            z,
                            face: 0.2,
                            size: 1.3,
                            flap: true,
                            crest: 1,
                        };
                    const moving = run.rolls > 1.2 || !!chase;
                    return {
                        x,
                        y: y + BOX.y + BOX.h + 0.05,
                        z,
                        // Looks back at you to shout
                        face: chase ? (street.speaks('kiki') ? 0 : 0.5) : 0.9,
                        size: chase ? 1.7 : 1.3,
                        crest: moving ? 1 : 0.5,
                        flap: moving && Math.sin(t * 3) > 0.2,
                    };
                }}
            />
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const [bell] = useState(buildBell);
    return (
        <>
            {DOORS.map((who) => (
                <Folk key={who} street={street as never} who={who} />
            ))}
            {DOORS.map((id) => (
                <Door
                    key={id}
                    street={street}
                    house={HOUSE[id]}
                    open={() => (run.isOpen(id) ? 1 : 0)}
                />
            ))}
            {DOORS.map((id) => (
                <At
                    key={id}
                    at={() => ({ ...bellOf(id), z: bellOf(id).z - 0.12 })}
                >
                    <mesh geometry={bell} material={street.materials.cloth} />
                </At>
            ))}
            <CatWindow street={street} />
            <Cart street={street} />
            <Track street={street} />
            <Fun street={street} cat={false} />
        </>
    );
}
