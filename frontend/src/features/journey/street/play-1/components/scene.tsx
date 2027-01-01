import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    BoxGeometry,
    MathUtils,
    RingGeometry,
    type Group,
    type Mesh,
    type MeshBasicMaterial,
    type PerspectiveCamera,
} from 'three';
import { Evening, Prints } from '../../components/evening';
import { Person } from '../../components/neighbour';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import { guides, PARCEL } from '../data/map';
import {
    fovOf,
    lens,
    photoCamera,
    photosOf,
    spotsIn,
    type PhotoKind,
} from '../engine/photos';
import type { ParcelRun } from '../engine/run';

type Props = { street: StreetState<ParcelRun> };

const WAVES = 3;
/** Light that runs out over the wet road where the phone has a signal. */
function Ring({ street }: Props) {
    const group = useRef<Group>(null);
    const waves = useRef<(Mesh | null)[]>([]);
    const edge = useRef<Mesh>(null);
    const [shapes] = useState(() => ({
        wave: new RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2),
        edge: new RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2),
    }));
    useFrame(({ clock }) => {
        const all = group.current;
        if (!all || !edge.current) return;
        const { ring } = street.run;
        all.visible = !!ring;
        if (!ring) return;
        const { x, y, z, r, on, near } = ring;
        all.position.set(x, y + 0.04, z);
        all.scale.set(r, 1, r);
        const seen = on ? 1 : near ** 1.5;
        waves.current.forEach((wave, i) => {
            if (!wave) return;
            const k = street.calm
                ? (i + 1) / WAVES
                : (clock.elapsedTime * 0.7 + i / WAVES) % 1;
            wave.scale.set(k, 1, k);
            (wave.material as MeshBasicMaterial).opacity =
                seen * (street.calm ? 0.35 : (1 - k) * 0.8);
        });
        (edge.current.material as MeshBasicMaterial).opacity = on ? 0.95 : 0;
    });
    const light = (
        <meshBasicMaterial color="#8dffe0" transparent depthWrite={false} />
    );
    return (
        <group ref={group} visible={false}>
            {Array.from({ length: WAVES }, (_, i) => (
                <mesh
                    key={i}
                    ref={(mesh) => {
                        waves.current[i] = mesh;
                    }}
                    geometry={shapes.wave}
                    layers={1}
                >
                    {light}
                </mesh>
            ))}
            <mesh ref={edge} geometry={shapes.edge} layers={1}>
                {light}
            </mesh>
        </group>
    );
}

/** Takes the two photos with the same pen as everything else, between two frames. */
function Camera({ street }: Props) {
    const parcel = useRef<Mesh>(null);
    const people = useRef<Group>(null);
    const taken = useRef<Partial<Record<PhotoKind, string>>>({});
    const [box] = useState(() =>
        make((b) => {
            b.box(0.5, 0.34, 0.42, '#d9a066', 0, 0, 0);
            b.box(0.09, 0.345, 0.425, '#f6d98f', 0, 0, 0);
            b.box(0.17, 0.11, 0.01, '#fffaf7', -0.13, 0.15, 0.212);
        }),
    );
    const { run, ink, calm } = street;

    // After the street has moved its camera: you look through the phone.
    useFrame(({ camera, size }, dt) => {
        const eye = camera as PerspectiveCamera;
        const { finder } = run;
        const aspect = size.width / size.height;
        let fov = 42;
        if (finder) {
            const k = MathUtils.smoothstep(finder.lift, 0, 1);
            const { from, at } = lens(finder);
            const there = eye.clone();
            there.position.copy(from);
            there.lookAt(at);
            eye.position.lerp(from, k);
            eye.quaternion.slerp(there.quaternion, k);
            fov = MathUtils.lerp(42, finder.near ? 16 : fovOf(aspect), k);
        }
        if (Math.abs(eye.fov - fov) > 0.01) {
            // Slowly onto the theatre, at once everywhere else
            eye.fov =
                finder?.near && !calm
                    ? MathUtils.damp(eye.fov, fov, 1.5, dt)
                    : fov;
            eye.updateProjectionMatrix();
        }
        eye.updateMatrixWorld();
    });

    useFrame(({ gl, scene, size }) => {
        const shape = `${size.width} ${size.height}`;
        const close = run.part === 'photo' || run.part === 'compare';
        const wanted = (['then', 'now'] as const).find((kind) => {
            if (kind === 'now' && run.part !== 'compare') return false;
            // Again from close by: the shadows are drawn around Bu.
            return taken.current[kind] !== `${shape} ${close && !!run.finder}`;
        });
        const needed = close || run.game.solved.includes('hangUp');
        if (!wanted || !needed || !parcel.current || !people.current) return;
        taken.current[wanted] = `${shape} ${close && !!run.finder}`;
        const bu = scene.getObjectByName('bu');
        parcel.current.visible = wanted === 'then';
        people.current.visible = wanted === 'now';
        if (bu) bu.visible = false;
        const aspect = size.width / size.height;
        const camera = photoCamera(aspect);
        ink.render(gl, scene, camera);
        const { width, height } = gl.domElement;
        const print = document.createElement('canvas');
        print.width = Math.min(1280, width);
        print.height = Math.round((print.width * height) / width);
        print
            .getContext('2d')!
            .drawImage(gl.domElement, 0, 0, print.width, print.height);
        photosOf(run).set(wanted, {
            url: print.toDataURL('image/webp', 0.85),
            aspect,
            spots: spotsIn(camera),
        });
        parcel.current.visible = false;
        people.current.visible = true;
        if (bu) bu.visible = true;
    }, 0.5);

    return (
        <>
            <mesh
                ref={parcel}
                geometry={box}
                material={street.materials.toon}
                position={[PARCEL.x, PARCEL.y, PARCEL.z]}
                rotation-y={-0.5}
                visible={false}
            />
            <group ref={people}>
                {(['auntie', 'uncle'] as const).map((who) => (
                    <group
                        key={who}
                        position={[guides[who].x, 0, guides[who].z]}
                        rotation-y={guides[who].face}
                    >
                        <Person
                            street={street}
                            who={who}
                            hat={who === 'auntie' ? 'umbrella' : 'cone'}
                        />
                    </group>
                ))}
            </group>
        </>
    );
}

/** The footprints that lightning shows at the end, and a card that somebody has lost. */
function Hook({ street }: Props) {
    const [seen, setSeen] = useState(street.run.prints);
    useEffect(() => street.listen(() => setSeen(street.run.prints)), [street]);
    const [card] = useState(() =>
        make((b) => {
            b.box(0.2, 0.012, 0.29, '#fffaf7', 0, 0, 0);
            b.box(0.16, 0.014, 0.25, '#7d3f98', 0, 0, 0);
        }),
    );
    if (!seen) return null;
    return (
        <>
            <Prints street={street} muddy />
            <mesh
                geometry={card}
                material={street.materials.toon}
                position={[1.5, 0.105, -1.2]}
                rotation-y={0.5}
            />
        </>
    );
}

export function Scene({ street }: Props) {
    return (
        <>
            <Evening street={street} />
            <Camera street={street} />
            <Ring street={street} />
            <Hook street={street} />
        </>
    );
}

/** The phone, high over the ears: a little higher, a little better. */
export function Held({ street }: Props) {
    const [body] = useState(() =>
        make((b) => {
            b.box(0.15, 0.28, 0.022, '#351d2d', 0, -0.1, 0);
        }),
    );
    const [screen] = useState(() => new BoxGeometry(0.125, 0.235, 0.004));
    return (
        <>
            <mesh geometry={body} material={street.materials.fur} />
            <mesh geometry={screen} position={[0, 0.04, 0.013]} layers={1}>
                <meshBasicMaterial color="#a9f5e2" />
            </mesh>
        </>
    );
}
