import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import {
    EquirectangularReflectionMapping,
    SRGBColorSpace,
    TextureLoader,
    Vector3,
    type Object3D,
    type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import type { Seat } from './examiner';
import { bakeLight, dispose, dressExaminer } from './surfaces';

/** What tools/rooms wrote next to the room. */
type RoomFacts = {
    camera: { position: Vec; target: Vec; fov: number };
    /** The brightest value of the light map. */
    light: number;
    /** The live light on the examiner. Daylight when left out. */
    lamps?: Lamps;
};
type Lamps = {
    window: string;
    strength: number;
    back: string;
    /** How much of the light all around falls on the examiner. Less in a white room. */
    around: number;
};
const DAY: Lamps = {
    window: '#fff1e2',
    strength: 2.1,
    back: '#ffd9b0',
    around: 1,
};
type Vec = [number, number, number];

export type Room = {
    root: Object3D;
    reflections: Texture;
    camera: { position: Vector3; target: Vector3; fov: number };
    seat: Seat;
    lamps: Lamps;
    hands: { hour?: Object3D; minute?: Object3D };
    dispose(): void;
};

/** The download is counted, because an examiner has about 10 MB. */
async function download(
    url: string,
    signal: AbortSignal,
    onShare?: (share: number) => void,
) {
    // The address is signed, so it needs no cookie, and nobody should learn it from a referrer.
    const response = await fetch(url, {
        signal,
        credentials: url.startsWith('/') ? 'same-origin' : 'omit',
        referrerPolicy: 'no-referrer',
    });
    if (!response.ok || !response.body) throw new Error('Download failed');
    const size = Number(response.headers.get('content-length')) || 0;
    if (!size || !onShare) return response.arrayBuffer();
    const pieces: Uint8Array<ArrayBuffer>[] = [];
    let loaded = 0;
    const reader = response.body.getReader();
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        pieces.push(value);
        loaded += value.length;
        onShare(Math.min(1, loaded / size));
    }
    return new Blob(pieces).arrayBuffer();
}

export const roomFolder = (slug: string) => `/speaking/${slug}`;

export async function loadRoom(
    folder: string,
    signal: AbortSignal,
): Promise<Room> {
    const file = (name: string) => `${folder}/${name}`;
    const [facts, glb, light, reflections] = await Promise.all([
        fetch(file('room.json'), { signal }).then(
            (response) => response.json() as Promise<RoomFacts>,
        ),
        download(file('room.glb'), signal),
        new TextureLoader().loadAsync(file('light.webp')),
        new HDRLoader().loadAsync(file('reflections.hdr')),
    ]);
    const { scene: root } = await new GLTFLoader().parseAsync(glb, '');
    light.flipY = false;
    light.channel = 1;
    light.colorSpace = SRGBColorSpace;
    // The map holds radiance and three wants irradiance.
    bakeLight(root, light, facts.light * Math.PI);
    reflections.mapping = EquirectangularReflectionMapping;
    root.updateMatrixWorld(true);
    const place = (name: string) => {
        const node = root.getObjectByName(name);
        if (!node) throw new Error(`The room has no ${name}`);
        return node.getWorldPosition(new Vector3());
    };
    const desk = place('DeskEdge');
    const { position, target, fov } = facts.camera;
    return {
        root,
        reflections,
        camera: {
            position: new Vector3(...position),
            target: new Vector3(...target),
            fov,
        },
        seat: {
            hips: place('Seat'),
            desk,
            paper: desk.clone().add(new Vector3(-0.31, 0, 0.25)),
        },
        lamps: facts.lamps ?? DAY,
        hands: {
            hour: root.getObjectByName('HourHand'),
            minute: root.getObjectByName('MinuteHand'),
        },
        dispose() {
            dispose(root);
            light.dispose();
            reflections.dispose();
        },
    };
}

export async function loadExaminer(
    url: string,
    signal: AbortSignal,
    onShare?: (share: number) => void,
): Promise<VRM> {
    const file = await download(url, signal, onShare);
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    const { userData } = await loader.parseAsync(file, '');
    const vrm: unknown = userData.vrm;
    if (!(vrm instanceof VRM)) throw new Error('This file is no examiner');
    if (signal.aborted) {
        VRMUtils.deepDispose(vrm.scene);
        signal.throwIfAborted();
    }
    VRMUtils.removeUnnecessaryVertices(vrm.scene);
    VRMUtils.combineSkeletons(vrm.scene);
    dressExaminer(vrm.scene);
    return vrm;
}
