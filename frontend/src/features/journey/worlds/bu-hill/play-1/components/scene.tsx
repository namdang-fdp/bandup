import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import { MeshBasicMaterial, type Group, type Mesh } from 'three';
import { make } from '../../../../street/engine/models';
import type { StreetState } from '../../../../street/engine/state';
import { within } from '../../../../street/logic/spot';
import { Fun } from '../../place/chime';
import { Folk } from '../../place/folks';
import { buildCover, type ThingId } from '../../place/models';
import { ClimbingRain } from '../../place/rain';
import { roomArea } from '../../place/spots';
import { At, Cat, Ring, Tank, Thing } from '../../place/things';
import { CAT_AT, goes, lies, map, strange, TANK_AT } from '../data/map';
import { items } from '../data/talk';
import type { HillRun } from '../engine/run';
import { hasLooked, isFree } from '../logic/game';

type Props = { street: StreetState<HillRun> };

/** Where a thing is right now. Nothing while somebody holds it in a way of their own. */
function spotOf({ game, walk, slip, folks }: HillRun, id: ThingId) {
    const placed = game.placed.includes(id);
    if (placed) return goes[id].spots[0];
    if (slip?.id === id) {
        // It slides off and falls
        const k = 1 - slip.left / 0.9;
        const spot = goes[id].spots[slip.spot];
        const { you } = walk;
        const go = Math.max(0, (k - 0.45) / 0.55);
        return {
            x: spot.x + (you.x - spot.x) * go,
            y:
                spot.y +
                (you.y + 0.4 - spot.y) * go +
                Math.sin(go * Math.PI) * 0.3,
            z: spot.z + (you.z - spot.z) * go,
            tilt: go * 1.2,
        };
    }
    if (game.carry === id) {
        const { x, y, z, face, air, stride, pace } = walk.you;
        return {
            x: x + Math.sin(face) * 0.3,
            y: y + air + 0.34 + Math.abs(Math.cos(stride)) * 0.05 * pace,
            z: z + Math.cos(face) * 0.3,
            face,
            size: id === 'chair' ? 0.75 : 0.9,
        };
    }
    if (isFree(game, id))
        return { ...lies[id], tilt: id === 'guitar' ? -0.25 : 0 };
    if (id === 'guitar') return undefined;
    if (id === 'helmet') return undefined;
    return {
        ...lies[id],
        tilt:
            id === 'clock' && folks.linh ? Math.sin(walk.clock * 40) * 0.08 : 0,
    };
}

/** The thing you carry, half to be seen where E would put it. */
function Preview({ street }: Props) {
    const { run } = street;
    const [ghost] = useState(
        () =>
            new MeshBasicMaterial({
                vertexColors: true,
                transparent: true,
                opacity: 0.55,
                depthWrite: false,
            }),
    );
    return items.map(({ id }) => (
        <At
            key={id}
            at={() => {
                const { near } = run.walk;
                return near?.kind === 'spot' &&
                    run.game.carry === id &&
                    !run.slip
                    ? goes[id].spots[Number(near.id)]
                    : undefined;
            }}
        >
            <Thing street={street} id={id} material={ghost} />
        </At>
    ));
}

/** Steam, light and music notes: what works again once it is home. */
function Alive({ street }: Props) {
    const steam = useRef<Group>(null);
    const light = useRef<Mesh>(null);
    const [parts] = useState(() => ({
        puff: make((b) => b.blob(0.09, '#fffaf7', 0, 0, 0, { facets: 2 })),
        glow: make((b) =>
            b.cyl(0.05, 0.34, 0.42, '#ffe9a6', 0, -0.42, 0, { sides: 18 }),
        ),
    }));
    useFrame(({ clock }) => {
        const { game } = street.run;
        const time = street.calm ? 0.5 : clock.elapsedTime;
        const cooks =
            game.placed.includes('pot') || !game.asked.includes('pot');
        const at = game.placed.includes('pot') ? goes.pot.spots[0] : lies.pot;
        if (steam.current) {
            steam.current.visible = cooks;
            steam.current.position.set(at.x, at.y + 0.42, at.z);
            steam.current.children.forEach((puff, i) => {
                const k = (time * 0.5 + i / 3) % 1;
                puff.position.set(Math.sin(time + i * 2) * 0.06, k * 0.55, 0);
                puff.scale.setScalar((1 - k) * 0.9 + 0.1);
            });
        }
        if (light.current) light.current.visible = game.placed.includes('lamp');
    });
    const lamp = goes.lamp.spots[0];
    return (
        <>
            <group ref={steam}>
                {[0, 1, 2].map((i) => (
                    <mesh
                        key={i}
                        geometry={parts.puff}
                        material={street.materials.bright}
                    />
                ))}
            </group>
            <mesh
                ref={light}
                geometry={parts.glow}
                material={street.materials.glow}
                position={[lamp.x + 0.1, lamp.y + 0.44, lamp.z]}
            />
        </>
    );
}

export function Scene({ street }: Props) {
    const { run } = street;
    const { game } = run;
    const [cover] = useState(buildCover);
    const using = (id: 'guitar' | 'helmet') => !game.asked.includes(id);
    return (
        <>
            <Folk
                street={street as never}
                who="sau"
                hands={
                    <At
                        at={() =>
                            using('guitar')
                                ? { x: 0.08, y: 0.42, z: 0.24 }
                                : undefined
                        }
                    >
                        <group
                            rotation={[0, 0, 1.15]}
                            position={[0.16, -0.06, 0.04]}
                        >
                            <Thing street={street} id="guitar" />
                        </group>
                    </At>
                }
            />
            <Folk
                street={street as never}
                who="minh"
                head={
                    <At
                        at={() =>
                            using('helmet') ? { x: 0, y: 0.4, z: 0 } : undefined
                        }
                    >
                        <Thing street={street} id="helmet" />
                    </At>
                }
            />
            <Folk street={street as never} who="linh" />
            <Folk street={street as never} who="binh" />
            {items.map(({ id }) => (
                <At key={id} at={() => spotOf(run, id)}>
                    <Thing street={street} id={id} />
                </At>
            ))}
            {items.map(({ id }) => (
                <At
                    key={id}
                    at={() => {
                        const spot =
                            game.cover[id] === 'covered' &&
                            !game.placed.includes(id) &&
                            run.slip?.id !== id &&
                            spotOf(run, id);
                        return spot
                            ? {
                                  ...spot,
                                  y: spot.y + 0.06,
                                  size: id === 'chair' ? 1 : 0.85,
                              }
                            : undefined;
                    }}
                >
                    <mesh geometry={cover} material={street.materials.cloth} />
                </At>
            ))}
            {/* What you may take, and where it may go */}
            {items.map(({ id }) => (
                <Ring
                    key={id}
                    street={street}
                    at={() =>
                        !game.carry &&
                        game.end === 'no' &&
                        hasLooked(game) &&
                        isFree(game, id) &&
                        lies[id]
                    }
                />
            ))}
            {[0, 1, 2].map((i) => (
                <Ring
                    key={i}
                    street={street}
                    color="#ff7fb0"
                    size={0.36}
                    at={() => {
                        const { carry } = game;
                        if (!carry || !game.told.includes(carry) || run.slip)
                            return undefined;
                        const { house, spots } = goes[carry];
                        return (
                            within(roomArea(house), run.walk.you) && spots[i]
                        );
                    }}
                />
            ))}
            {(['lamp', 'tank', 'gap'] as const).map((id) => (
                <Ring
                    key={id}
                    street={street}
                    at={() => !game.looked.includes(id) && strange[id]}
                />
            ))}
            <At at={() => TANK_AT}>
                <Tank street={street} />
            </At>
            <Cat
                street={street}
                at={() => ({
                    ...CAT_AT,
                    face: -1.2,
                    act:
                        game.end === 'fish' || game.end === 'done'
                            ? 'lick'
                            : 'away',
                })}
            />
            <Preview street={street} />
            <Fun street={street} />
            <Alive street={street} />
            <ClimbingRain
                street={street}
                front={() => run.rain ?? -60}
                dry={(x, z) =>
                    map.rooms.some(({ area }) => within(area, { x, z }))
                }
            />
        </>
    );
}
