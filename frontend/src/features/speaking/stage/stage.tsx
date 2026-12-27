'use client';

import { VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
    AgXToneMapping,
    MathUtils,
    PCFShadowMap,
    Vector3,
    type DirectionalLight,
    type PerspectiveCamera,
} from 'three';
import { Examiner, type Cue } from './examiner';
import type { GestureName } from './gestures';
import { loadExaminer, loadRoom, type Room } from './load';
import { approach } from './maths';
import { createQuality } from './quality';

export type StageHandle = {
    play(name: GestureName): void;
    nod(): void;
};
type Props = {
    folder: string;
    /** The signed address of a VRM file. Without one the chair stays empty. */
    model: string | null;
    /** Asked in every frame. */
    cue: () => Cue;
    still: boolean;
    /** Nearer to the face. */
    close?: boolean;
    onShare?: (share: number) => void;
    onReady?: (handle: StageHandle) => void;
    /** The files did not come, or this computer cannot draw them. */
    onFail: (reason: 'files' | 'slow' | 'lost') => void;
};

/** Half of what has to be seen of the examiner from side to side, in metres. */
const HALF_WIDTH = 0.46;

type Lean = { x: number; y: number };
/** What `close` adds to the place, the aim and the lens of the room. */
const NEAR = { y: 0.05, z: -0.42, aim: 0.2, fov: -6 };

/** `pointer` is where the mouse is, from -1 to 1. */
function aim(
    camera: PerspectiveCamera,
    { camera: view }: Room,
    aspect: number,
    pointer: Lean,
    lean: Lean,
    near: number,
    dt: number,
) {
    // As if the learner moved in the chair. It shows that the room is deep.
    lean.x = approach(lean.x, pointer.x * 0.05, 0.35, dt);
    lean.y = approach(lean.y, pointer.y * 0.025, 0.35, dt);
    camera.position.copy(view.position);
    camera.position.x += lean.x;
    camera.position.y += lean.y + NEAR.y * near;
    camera.position.z += NEAR.z * near;
    camera.lookAt(
        view.target.x,
        view.target.y + NEAR.aim * near,
        view.target.z,
    );
    // A phone is narrow: open the lens until both hands fit.
    const distance = view.position.distanceTo(view.target);
    const needed = MathUtils.radToDeg(
        // Close up the hands may leave the picture.
        2 * Math.atan((HALF_WIDTH * (1 - 0.45 * near)) / aspect / distance),
    );
    const fov = Math.max(view.fov + NEAR.fov * near, needed);
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
}

const MIDDLE = { x: 0, y: 0 };

function setClock({ hour, minute }: Room['hands']) {
    const now = new Date();
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    if (minute) minute.rotation.z = (-minutes / 60) * Math.PI * 2;
    if (hour)
        hour.rotation.z =
            (-((now.getHours() % 12) + minutes / 60) / 12) * Math.PI * 2;
}

function Scene({
    room,
    vrm,
    cue,
    still,
    close = false,
    onReady,
    onFail,
}: Omit<Props, 'folder' | 'model' | 'onShare'> & {
    room: Room;
    vrm: VRM | null;
}) {
    const gl = useThree((state) => state.gl);
    const setDpr = useThree((state) => state.setDpr);
    const lean = useRef<Lean>({ x: 0, y: 0 });
    const near = useRef(close ? 1 : 0);
    const key = useRef<DirectionalLight>(null);
    const examiner = useRef<Examiner>(null);
    const [quality] = useState(() => createQuality(devicePixelRatio));
    const eye = useMemo(() => new Vector3(), []);

    useLayoutEffect(() => setDpr(quality.sharpness()), [quality, setDpr]);

    useLayoutEffect(() => {
        const light = key.current;
        if (!light) return;
        light.target.position.set(0, 1.1, 0.15);
        light.target.updateMatrixWorld();
    }, []);

    // It moves the bones of the file, so it is made once for each file and never while rendering.
    const calls = useRef({ cue, onReady });
    useEffect(() => {
        calls.current = { cue, onReady };
    });
    useEffect(() => {
        const made = vrm && new Examiner(vrm, room.seat, still);
        examiner.current = made;
        made?.settle(calls.current.cue(), room.camera.position);
        calls.current.onReady?.({
            play: (name) => made?.play(name),
            nod: () => made?.nod(),
        });
        return () => {
            examiner.current = null;
        };
    }, [vrm, room, still]);

    useEffect(() => {
        const lost = (event: Event) => {
            event.preventDefault();
            onFail('lost');
        };
        const { domElement } = gl;
        domElement.addEventListener('webglcontextlost', lost);
        return () => domElement.removeEventListener('webglcontextlost', lost);
    }, [gl, onFail]);

    useFrame(({ camera, pointer, size }, dt) => {
        near.current = still
            ? Number(close)
            : approach(near.current, Number(close), 0.22, dt);
        aim(
            camera as PerspectiveCamera,
            room,
            size.width / size.height,
            still ? MIDDLE : pointer,
            lean.current,
            near.current,
            dt,
        );
        setClock(room.hands);
        examiner.current?.update(dt, cue(), eye.copy(camera.position));
        const before = quality.sharpness();
        if (quality.next(dt)) onFail('slow');
        else if (quality.sharpness() !== before) setDpr(quality.sharpness());
    });

    return (
        <>
            <primitive object={room.reflections} attach="environment" />
            <Around share={room.lamps.around} />
            <primitive object={room.root} />
            {vrm && <primitive object={vrm.scene} />}
            {/* The window, only for the examiner: the room has its light already. */}
            <directionalLight
                ref={key}
                position={[-2.6, 2.1, 1.9]}
                color={room.lamps.window}
                intensity={room.lamps.strength}
                castShadow
                shadow-mapSize={[1024, 1024]}
                shadow-camera-left={-0.8}
                shadow-camera-right={0.8}
                shadow-camera-top={0.8}
                shadow-camera-bottom={-0.8}
                shadow-camera-near={1.5}
                shadow-camera-far={5}
                shadow-normalBias={0.004}
                shadow-bias={-0.0004}
                shadow-radius={5}
            />
            {/* From the shelves behind: it parts dark hair and a dark suit from the chair. */}
            <directionalLight
                position={[1.7, 1.9, -1.8]}
                color={room.lamps.back}
                intensity={0.9}
            />
            {/* Hands darken the table below them. */}
            <mesh
                rotation-x={-Math.PI / 2}
                position={[
                    0,
                    room.seat.desk.y + 0.0008,
                    room.seat.desk.z + 0.36,
                ]}
                receiveShadow
            >
                <planeGeometry args={[1.68, 0.72]} />
                <shadowMaterial opacity={0.3} color="#2a1a10" />
            </mesh>
        </>
    );
}

function Around({ share }: { share: number }) {
    const get = useThree((state) => state.get);
    useLayoutEffect(() => {
        get().scene.environmentIntensity = share;
    }, [get, share]);
    return null;
}

/** The room with the examiner. The page around it works without it. */
export function Stage({ folder, model, onShare, onFail, ...rest }: Props) {
    const [set, setSet] = useState<{ room: Room; vrm: VRM | null }>();
    const calls = useRef({ onShare, onFail });
    useEffect(() => {
        calls.current = { onShare, onFail };
    });

    useEffect(() => {
        const leaving = new AbortController();
        const { signal } = leaving;
        let loaded: { room?: Room; vrm?: VRM | null } = {};
        const free = () => {
            loaded.room?.dispose();
            if (loaded.vrm) VRMUtils.deepDispose(loaded.vrm.scene);
            loaded = {};
        };
        Promise.all([
            loadRoom(folder, signal).then((room) => (loaded.room = room)),
            model
                ? loadExaminer(model, signal, (share) =>
                      calls.current.onShare?.(share),
                  ).then((vrm) => (loaded.vrm = vrm))
                : null,
        ]).then(
            ([room, vrm]) => (signal.aborted ? free() : setSet({ room, vrm })),
            () => {
                free();
                if (!signal.aborted) calls.current.onFail('files');
            },
        );
        return () => {
            leaving.abort();
            setSet(undefined);
            free();
        };
    }, [folder, model]);

    if (!set) return null;
    return (
        <Canvas
            aria-hidden
            shadows={{ type: PCFShadowMap }}
            gl={{
                antialias: true,
                powerPreference: 'high-performance',
                toneMapping: AgXToneMapping,
                toneMappingExposure: 1,
            }}
            camera={{ fov: set.room.camera.fov, near: 0.1, far: 20 }}
        >
            <Scene {...set} {...rest} onFail={onFail} />
        </Canvas>
    );
}
