import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { Vector3, type Group, type Mesh } from 'three';
import { buildBody, COMPANY, HIP, lookOf, SHOULDER } from '../engine/body';
import { createFigure, limbs } from '../engine/figure';
import { SHADE } from '../engine/player';
import type { TownState } from '../engine/town';
import { poseOf } from '../engine/gestures';
import type { Sayings } from '../live/sayings';
import { inView } from '../live/sight';
import type { Crowd, Spot } from '../live/crowd';
import { alley } from '../maps/alley';
import { cafe } from '../maps/cafe';
import { Disc } from './disc';

type OthersProps = {
    town: TownState;
    crowd: Crowd;
    sayings: Sayings;
    ids: readonly string[];
};

/** Everybody else. They walk through each other and through you, so nobody is in the way. */
export function Others({ town, crowd, sayings, ids }: OthersProps) {
    const [bodies] = useState(() => COMPANY.map(buildBody));
    useEffect(
        () => () =>
            bodies
                .flatMap((parts) => Object.values(parts))
                .forEach((part) => part.dispose()),
        [bodies],
    );
    /** Who is drawn, when the computer cannot draw them all. */
    const nearest = useRef<ReadonlySet<string>>(undefined);

    useFrame(() => {
        const most = town.quality.people();
        if (ids.length <= most) {
            nearest.current = undefined;
            return;
        }
        const { x, z } = town.player;
        const away = (id: string) => {
            const spot = crowd.spot(id);
            return spot && inView(spot, !!town.place.room)
                ? Math.hypot(spot.x - x, spot.z - z)
                : Infinity;
        };
        const sorted = ids
            .map((id) => [away(id), id] as const)
            .sort(([a], [b]) => a - b);
        nearest.current = new Set(sorted.slice(0, most).map(([, id]) => id));
    });

    return ids.map((id) => (
        <Other
            key={id}
            town={town}
            body={bodies[lookOf(id)]}
            spot={() => crowd.spot(id)}
            gesture={() => sayings.gesture(id)}
            drawn={() => nearest.current?.has(id) ?? true}
        />
    ));
}

type OtherProps = {
    town: TownState;
    body: ReturnType<typeof buildBody>;
    spot: () => Spot | undefined;
    gesture: () => ReturnType<Sayings['gesture']>;
    drawn: () => boolean;
};

function Other({ town, body, spot, gesture, drawn }: OtherProps) {
    const [figure] = useState(createFigure);
    const root = useRef<Group>(null);
    const rig = useRef<Group>(null);
    const shadow = useRef<Mesh>(null);

    useFrame(({ camera, clock }, dt) => {
        if (!root.current || !rig.current || !shadow.current) return;
        const at = spot();
        root.current.visible = !!at && inView(at, !!town.place.room) && drawn();
        if (!at || !root.current.visible) return;
        const { x, z, face, pace, air, seat } = at;
        const place = at.place === 'cafe' ? cafe : alley;
        const { y, stride, swing, lean } = figure.step(at, place, dt);
        root.current.position.set(x, y, z);
        const idle = town.calm ? 0 : 1 - pace;
        rig.current.position.y =
            air + Math.abs(Math.cos(stride)) * 0.045 * pace;
        rig.current.rotation.set(lean, face, 0, 'YXZ');
        rig.current.scale.y =
            1 + Math.sin(clock.elapsedTime * 2.2 + x) * 0.012 * idle;
        const [, , left, right, leftArm, rightArm] = rig.current.children;
        const turns = limbs(at, swing);
        left.rotation.x = turns[0];
        right.rotation.x = turns[1];
        leftArm.rotation.set(turns[2], 0, -0.16 - air);
        rightArm.rotation.set(turns[3], 0, 0.16 + air);
        const shown = gesture();
        if (shown) {
            const pose = poseOf(shown.kind, shown.ms, town.calm);
            leftArm.rotation.set(pose.left[0], 0, pose.left[1]);
            rightArm.rotation.set(pose.right[0], 0, pose.right[1]);
            rig.current.position.y += pose.hop;
        }
        shadow.current.visible = !seat;
        shadow.current.scale.setScalar(1 - Math.min(0.5, air));
        // Never around the camera
        rig.current.visible =
            camera.position.distanceTo(new Vector3(x, y + 0.8, z)) > 0.7;
    });

    const { toon } = town.materials;
    return (
        <group ref={root} visible={false}>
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
                    />
                ))}
            </group>
            <Disc ref={shadow} position-y={SHADE} />
        </group>
    );
}
