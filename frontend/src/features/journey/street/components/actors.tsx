import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { Vector3, type Group, type PerspectiveCamera } from 'three';
import { Disc } from '@/features/town/components/disc';
import {
    buildBody,
    HIP,
    SHOULDER,
    type Look,
} from '@/features/town/engine/body';
import { limbs } from '@/features/town/engine/figure';
import type { StreetState } from '../engine/state';

const BU: Look = {
    top: '#fff4e6',
    collar: '#f2a3c0',
    legs: '#fff4e6',
    shoes: '#fff4e6',
    skin: '#fff4e6',
    hair: '#ba4374',
};
const NAM: Look = {
    top: '#178f86',
    collar: '#fff4e6',
    legs: '#4a4250',
    shoes: '#fff4e6',
    skin: '#f3c19d',
    hair: '#fff4e6',
    short: true,
    bag: true,
};
const STILL = { x: 0, z: 0, run: false, jump: false, use: false };

function Body({
    look,
    street,
    pose,
}: {
    look: Look;
    street: StreetState;
    pose: () => {
        x: number;
        y: number;
        z: number;
        face: number;
        stride: number;
        pace: number;
        air: number;
        run: boolean;
        shown: boolean;
    };
}) {
    const [body] = useState(() => buildBody(look));
    const root = useRef<Group>(null);
    useFrame(() => {
        const group = root.current;
        if (!group) return;
        const { x, y, z, face, stride, pace, air, run, shown } = pose();
        group.visible = shown;
        group.position.set(x, y + air, z);
        group.rotation.y = face;
        const turns = limbs(
            { air },
            Math.sin(stride) * pace * (run ? 0.95 : 0.62),
        );
        group.children.slice(2, 6).forEach((limb, i) => {
            limb.rotation.x = turns[i];
        });
    });
    const { toon } = street.materials;
    return (
        <group ref={root}>
            <mesh geometry={body.torso} material={toon} />
            <mesh geometry={body.head} material={toon} position-y={0.84} />
            {[-1, 1].map((s) => (
                <mesh
                    key={s}
                    geometry={body.leg}
                    material={toon}
                    position={[s * 0.095, HIP, 0]}
                />
            ))}
            {[-1, 1].map((s) => (
                <mesh
                    key={s}
                    geometry={body.arm}
                    material={toon}
                    position={[s * 0.19, SHOULDER, 0]}
                />
            ))}
        </group>
    );
}

/** Moves the mission on, then the camera, then draws both of you. */
export function Actors({ street }: { street: StreetState }) {
    const canvas = useThree(({ gl }) => gl.domElement);
    const shadow = useRef<import('three').Mesh>(null);
    const { run, controls } = street;
    useEffect(() => controls.connect(canvas), [controls, canvas]);
    useFrame(({ camera, size }, dt) => {
        const input = controls.read();
        if (!street.paused)
            run.step(street.scene === 'end' ? STILL : input, dt);
        street.camera.follow(
            camera as PerspectiveCamera,
            run,
            controls.look.zoom,
            street.scene,
            dt,
        );
        camera.updateMatrixWorld();
        const at = new Vector3();
        street.setProject(({ x, y, z }) => {
            at.set(x, y, z).project(camera);
            return {
                x: ((at.x + 1) / 2) * size.width,
                y: ((1 - at.y) / 2) * size.height,
            };
        });
        shadow.current?.position.set(run.you.x, run.you.y + 0.02, run.you.z);
    });
    return (
        <>
            <Body
                look={BU}
                street={street}
                pose={() => ({
                    ...run.you,
                    run: run.you.speed > 3,
                    shown: true,
                })}
            />
            <Body
                look={NAM}
                street={street}
                pose={() => ({ ...run.nam, shown: run.nam.there })}
            />
            <Disc ref={shadow} />
        </>
    );
}
