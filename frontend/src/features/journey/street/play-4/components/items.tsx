import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
    BoxGeometry,
    CircleGeometry,
    DoubleSide,
    type Group,
    type Mesh,
} from 'three';
import { Door } from '../../components/door';
import { Picture } from '../../components/picture';
import { make } from '../../engine/models';
import type { StreetState } from '../../engine/state';
import { about } from '../data/case';
import { things } from '../data/map';
import { DOOR } from '../data/yard';
import { picturesOf } from '../engine/pictures';
import type { CaseRun } from '../engine/run';
import { foundAll } from '../logic/case';

type Props = { street: StreetState<CaseRun> };
const YELLOW = '#ffd23e';

/** The book on the sill, the bill in the wind, the two screens and the back door. */
export function Items({ street }: Props) {
    const { toon, bright } = street.materials;
    const pictures = picturesOf(street);
    const [models] = useState(() => ({
        book: make((b) => {
            for (const side of [-1, 1])
                b.box(0.17, 0.03, 0.24, '#fffaf7', side * 0.085, 0, 0, {
                    rot: [0, 0, side * 0.08],
                });
            b.box(0.38, 0.015, 0.27, '#33369a', 0, -0.012, 0);
        }),
        leaf: make((b) => {
            b.box(0.16, 0.006, 0.23, '#fff4e6', 0.08, 0, 0);
        }),
        edge: new BoxGeometry(0.46, 0.008, 0.35),
        shine: new CircleGeometry(0.62, 24),
    }));
    useEffect(
        () =>
            street.onDispose(() =>
                Object.values(models).forEach((model) => model.dispose()),
            ),
        [street, models],
    );
    const book = useRef<Mesh>(null);
    const leaf = useRef<Mesh>(null);
    const bill = useRef<Group>(null);
    const tape = useRef<Mesh>(null);
    const mail = useRef<Mesh>(null);
    useFrame(({ clock }) => {
        const { run, calm } = street;
        const { game, walk } = run;
        const time = calm ? 0 : clock.elapsedTime;
        const beat = calm || Math.sin(time * 4) > -0.3;
        if (book.current)
            book.current.visible =
                beat && !game.papers.includes('tu') && !run.onTape;
        if (leaf.current) {
            leaf.current.visible = run.pose.digs;
            leaf.current.rotation.z = calm ? 1 : (walk.clock * 6) % Math.PI;
        }
        if (bill.current) {
            const now = run.bill;
            bill.current.visible = !!now;
            if (now) {
                const { x, y, z } = now.at;
                const flies = now.left > 0;
                const flat = y < 0.3 && !flies;
                bill.current.position.set(x, y + 0.02, z);
                bill.current.rotation.set(
                    flat ? -Math.PI / 2 : flies ? time * 9 : -0.2,
                    flies ? time * 7 : Math.sin(time * 3) * 0.3,
                    flat ? Math.sin(time * 9) * 0.12 : Math.sin(time * 7) * 0.2,
                );
            }
        }
        if (tape.current)
            tape.current.visible =
                beat && game.segment === 'papers' && foundAll(game);
        if (mail.current)
            mail.current.visible = beat && !game.papers.includes('nam');
    });
    const { book: at, screen, computer } = things;
    return (
        <>
            <group position={[at.x, 1.05, -1.24]}>
                <mesh geometry={models.book} material={toon} />
                <mesh
                    ref={leaf}
                    geometry={models.leaf}
                    material={toon}
                    position-y={0.03}
                />
                <mesh
                    ref={book}
                    geometry={models.edge}
                    position-y={-0.022}
                    layers={1}
                >
                    <meshBasicMaterial color={YELLOW} />
                </mesh>
            </group>
            <group ref={bill}>
                <mesh geometry={pictures.hoa.shape} material={bright}>
                    <meshBasicMaterial
                        map={pictures.hoa.map}
                        side={DoubleSide}
                    />
                </mesh>
            </group>
            <group position={[screen.x, 1.25, -1.245]}>
                <Picture of={pictures.tape} z={0.006} />
                <mesh
                    ref={tape}
                    geometry={models.shine}
                    layers={1}
                    position-z={0.02}
                >
                    <meshBasicMaterial
                        color="#9ff0d8"
                        transparent
                        opacity={0.35}
                        depthWrite={false}
                    />
                </mesh>
            </group>
            <group position={[computer.x, 1.21, -7.655]}>
                <Picture of={pictures.mail} z={0.006} />
                <mesh
                    ref={mail}
                    geometry={models.shine}
                    layers={1}
                    position-z={0.02}
                >
                    <meshBasicMaterial
                        color="#a9d8ff"
                        transparent
                        opacity={0.35}
                        depthWrite={false}
                    />
                </mesh>
            </group>
            <Door
                street={street}
                x={DOOR.x - 0.56}
                z={DOOR.z + 0.06}
                w={1.12}
                color="#3f8f95"
                along="x"
                turn={-1.35}
                open={() =>
                    street.run.game.segment === 'fill' ||
                    street.run.game.segment === 'done'
                }
            />
        </>
    );
}

/** In Bu's paws: the paper that is about the one you look at. */
export function Held({ street }: Props) {
    const { run } = street;
    const [id, setId] = useState(run.asking);
    useEffect(
        () => street.listen(() => run.asking && setId(run.asking)),
        [street, run],
    );
    const pictures = picturesOf(street);
    const paper = id === 'three' ? 'note' : about(run.culprit, id ?? 'one');
    return (
        <mesh geometry={pictures[paper].shape} layers={1}>
            <meshBasicMaterial map={pictures[paper].map} side={DoubleSide} />
        </mesh>
    );
}
