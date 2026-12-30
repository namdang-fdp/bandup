import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import { buildBody, HIP, SHOULDER } from '../engine/body';
import { limbs } from '../engine/figure';
import { createGlasses } from '../engine/glass';
import { poseOf } from '../engine/gestures';
import { hear, REACH, SILENT } from '../engine/hearing';
import { SHADE, stepPlayer, type Offer } from '../engine/player';
import { RECIPES } from '../engine/story';
import type { TownState } from '../engine/town';
import { createView } from '../engine/view';
import type { Talk } from '../engine/visit';
import type { PlaceName } from '../engine/walk';
import type { Sayings } from '../live/sayings';
import { Disc } from './disc';

type PlayerProps = {
    town: TownState;
    /** What you show the others right now. */
    gesture?: () => ReturnType<Sayings['gesture']>;
    /** Called when there is something else to do here, or nothing any more. */
    onOffer: (offer?: Offer) => void;
    /** Called when there is something new between you and a guest. */
    onTalk?: (talk: Talk) => void;
    onDoor: (to: PlaceName) => void;
};

export function Player({
    town,
    gesture,
    onOffer,
    onTalk,
    onDoor,
}: PlayerProps) {
    const canvas = useThree(({ gl }) => gl.domElement);
    const [body] = useState(buildBody);
    const [view] = useState(createView);
    const [glasses] = useState(createGlasses);
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);
    const glass = useRef<Mesh>(null);
    const offered = useRef<Offer>(undefined);
    const told = useRef<Talk>(undefined);

    useEffect(() => town.controls.connect(canvas), [town, canvas]);

    useFrame(({ camera, clock }, elapsed) => {
        if (!root.current || !rig.current || !shadow.current) return;
        if (!glass.current) return;
        const me = town.player;
        const { visit } = town;
        const { look, read } = town.controls;
        const input = read();
        const { stepped, landed, offer, tile, door } = stepPlayer(
            me,
            input,
            look.yaw,
            elapsed,
            visit?.around(town.place) ?? town.place,
        );
        if (door) onDoor(door);
        // The door may already have led somewhere else.
        const { place } = town;
        if (stepped || landed) {
            const onPavement = place.groundAt(me.x, me.z) > 0;
            town.sound.footstep(onPavement, input.run || landed);
        }
        if (tile !== undefined) town.sound.note(tile);
        town.sound.setIndoors(!!place.room);
        for (const name of ['radio', 'well'] as const) {
            const source = place.uses.find(
                (use) => use.kind === 'sound' && use.name === name,
            );
            town.sound.hear(
                name,
                source ? hear(source, REACH[name], me, look.yaw) : SILENT,
            );
        }
        if (offer !== offered.current) {
            offered.current = offer;
            onOffer(offer);
        }
        const { x, z, y, air, face, stride, pace, seat } = me;
        const you = place.room && { x, z, seated: !!seat };
        visit?.step(elapsed, you, input.use);
        if (visit && visit.talk !== told.current) {
            told.current = visit.talk;
            onTalk?.(visit.talk);
        }

        const time = clock.elapsedTime;
        /** How much of standing around there is to see. */
        const idle = town.calm ? 0 : 1 - pace;
        const swing = Math.sin(stride) * pace * (input.run ? 0.95 : 0.62);
        root.current.position.set(x, y + air, z);
        root.current.rotation.y = face;
        const [, head, leftLeg, rightLeg, leftArm, rightArm] =
            rig.current.children;
        rig.current.position.y = Math.abs(Math.cos(stride)) * 0.045 * pace;
        rig.current.rotation.x = pace * (input.run ? 0.16 : 0.05);
        rig.current.scale.y = 1 + Math.sin(time * 2.2) * 0.012 * idle;
        const turns = limbs(me, swing);
        leftLeg.rotation.x = turns[0];
        rightLeg.rotation.x = turns[1];
        leftArm.rotation.set(turns[2], 0, -0.16 - air);
        rightArm.rotation.set(turns[3], 0, 0.16 + air);
        const shown = gesture?.();
        if (shown) {
            const pose = poseOf(shown.kind, shown.ms, town.calm);
            leftArm.rotation.set(pose.left[0], 0, pose.left[1]);
            rightArm.rotation.set(pose.right[0], 0, pose.right[1]);
            rig.current.position.y += pose.hop;
        }
        const carried = visit?.carried;
        glass.current.visible = !!carried;
        if (carried) {
            rightArm.rotation.set(-1.1, 0, -0.1);
            glass.current.geometry = glasses(carried);
            glass.current.quaternion.copy(rightArm.quaternion).invert();
        }
        head.rotation.set(
            0,
            Math.sin(time * 0.5) * 0.25 * idle,
            Math.sin(stride) * 0.04 * pace,
        );
        shadow.current.visible = !seat;
        shadow.current.position.set(x, y + SHADE, z);
        shadow.current.scale.setScalar(1 - Math.min(0.5, air));

        const distance = view.follow(camera, me, look, elapsed, place);
        // Squeezed against a wall: look through your own eyes.
        root.current.visible = distance > 0.95;
    });

    const { toon } = town.materials;
    return (
        <>
            <group ref={root}>
                <group ref={rig}>
                    <mesh geometry={body.torso} material={toon} receiveShadow />
                    <mesh
                        geometry={body.head}
                        material={toon}
                        position-y={0.84}
                        receiveShadow
                    />
                    {[-1, 1].map((side) => (
                        <mesh
                            key={side}
                            geometry={body.leg}
                            material={toon}
                            position={[side * 0.095, HIP, 0]}
                            receiveShadow
                        />
                    ))}
                    {[-1, 1].map((side) => (
                        <mesh
                            key={side}
                            geometry={body.arm}
                            material={toon}
                            position={[side * 0.19, SHOULDER, 0]}
                            receiveShadow
                        >
                            {side > 0 && (
                                <mesh
                                    ref={glass}
                                    geometry={glasses(RECIPES.tea)}
                                    material={toon}
                                    position={[0, -0.36, 0.04]}
                                    visible={false}
                                />
                            )}
                        </mesh>
                    ))}
                </group>
            </group>
            <Disc ref={shadow} />
        </>
    );
}
