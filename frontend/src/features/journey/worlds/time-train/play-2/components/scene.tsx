import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { CircleGeometry, type Group, type Mesh } from 'three';
import { ball, make, WHITE } from '../../../../street/engine/models';
import type { StreetState } from '../../../../street/engine/state';
import { Rider, type Seen } from '../../place/components/riders';
import { Train } from '../../place/components/train';
import { CHANGES, type Change } from '../data/talk';
import { PLACES, type DifferencesRun } from '../engine/run';

type Props = { street: StreetState<DifferencesRun> };
const ALL = ['quang', 'khoa', 'an', 'vy'] as const;

function seen(run: DifferencesRun, who: (typeof ALL)[number]): Seen {
    const { people, quang, game } = run;
    if (who === 'quang') return { at: quang, lantern: true };
    if (who === 'vy')
        return {
            at: people.vy,
            face: game.found.includes('bread') ? 'smile' : 'flat',
        };
    return {
        at: people[who],
        pose: 'sits',
        face: who === 'khoa' && !game.met ? 'flat' : 'smile',
    };
}

/** What he sees, on the floor: so you know where not to stand. */
function View({ street }: Props) {
    const [shape] = useState(() =>
        new CircleGeometry(3.4, 20, Math.PI / 6, (Math.PI * 2) / 3).rotateX(
            Math.PI / 2,
        ),
    );
    useEffect(() => () => shape.dispose(), [shape]);
    const mesh = useRef<Mesh>(null);
    useFrame(() => {
        if (!mesh.current) return;
        const { quang, isOut, mercy } = street.run;
        mesh.current.visible = isOut && !mercy;
        mesh.current.position.set(quang.x, 0.035, quang.z);
        mesh.current.rotation.y = quang.face;
    });
    return (
        <mesh ref={mesh} geometry={shape} layers={1}>
            <meshBasicMaterial
                color="#ffe27a"
                transparent
                opacity={0.34}
                depthWrite={false}
                side={2}
            />
        </mesh>
    );
}

/** A gold star over what you have found. */
function Star({ street, id }: Props & { id: Change }) {
    const [shape] = useState(() =>
        make((b) => {
            b.add(new CircleGeometry(0.13, 5), '#f7c93a');
            for (let i = 0; i < 5; i++)
                b.add(new CircleGeometry(0.1, 3), '#f7c93a', {
                    pos: [
                        Math.cos((i * Math.PI * 2) / 5 + 0.63) * 0.11,
                        Math.sin((i * Math.PI * 2) / 5 + 0.63) * 0.11,
                        0.002,
                    ],
                    rot: [0, 0, (i * Math.PI * 2) / 5 + 0.63],
                });
        }),
    );
    const group = useRef<Group>(null);
    useFrame(({ clock }) => {
        if (!group.current) return;
        group.current.visible = street.run.game.found.includes(id);
        group.current.rotation.z = street.calm
            ? 0
            : Math.sin(clock.elapsedTime * 2) * 0.15;
    });
    const { x, y } = PLACES[id];
    return (
        <group ref={group} position={[x + 0.5, y + 0.2, -1.5]}>
            <mesh geometry={shape} material={street.materials.bright} />
        </group>
    );
}

export function Scene({ street }: Props) {
    return (
        <>
            <Train street={street} />
            <View street={street} />
            {CHANGES.map((id) => (
                <Star key={id} street={street} id={id} />
            ))}
            {ALL.map((who) => (
                <Rider
                    key={who}
                    street={street}
                    who={who}
                    see={() => seen(street.run, who)}
                />
            ))}
        </>
    );
}

/** The photo of the last round. */
export function Held({ street }: Props) {
    const [shape] = useState(() =>
        make((b) => {
            b.box(0.3, 0.26, 0.012, WHITE, 0, -0.12, 0);
            b.box(0.26, 0.17, 0.014, '#a83f55', 0, -0.05, 0.002);
            b.box(0.09, 0.07, 0.016, '#4f7fc4', 0.02, -0.04, 0.003);
            b.add(ball(0.025, 8), '#ffd98a', {
                pos: [-0.08, 0.07, 0.01],
                scale: [1, 1, 0.2],
            });
        }),
    );
    return <mesh geometry={shape} material={street.materials.cloth} />;
}
