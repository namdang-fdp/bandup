import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { PlaneGeometry, type Group, type Mesh } from 'three';
import { ease } from '@/features/town/engine/player';
import { signFamily } from '@/features/town/fonts';
import { paint } from '../../../../street/engine/print';
import type { StreetState } from '../../../../street/engine/state';
import { useHud } from '../../place/panels';
import { At } from '../../place/things';
import { TRACK } from '../data/map';
import { heightAt, LANE, PIECE } from '../engine/chase';
import type { HillGame } from '../engine/run';
import { buildForks, buildPiece, buildRope, buildShroud } from './models';

type Props = { street: StreetState<HillGame> };
const KINDS = 3;
/** So many pieces lie before you, one behind. */
const SHOWN = 6;
const CLOTHS = ['#fff4e6', '#ffe28a', '#cfe8f5'];

/** A towel with an answer printed on it. */
function Towel({
    street,
    text,
    color,
    lane,
}: Props & { text: string; color: string; lane: number }) {
    const [{ map, shape }] = useState(() => ({
        shape: new PlaneGeometry(2.06, 1.24),
        map: paint(824, 496, (ctx, w, h) => {
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#ba4374';
            for (const y of [22, h - 46]) ctx.fillRect(0, y, w, 24);
            ctx.lineWidth = 16;
            ctx.strokeRect(0, 0, w, h);
            ctx.fillStyle = '#351d2d';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const words = text.split(' ');
            let size = 150;
            let rows: string[] = [];
            for (; size > 60; size -= 6) {
                ctx.font = `700 ${size}px ${signFamily}`;
                rows = [''];
                for (const word of words) {
                    const longer = `${rows.at(-1)} ${word}`.trim();
                    if (ctx.measureText(longer).width > w - 70) rows.push(word);
                    else rows[rows.length - 1] = longer;
                }
                if (
                    rows.length <= 2 &&
                    rows.every((row) => ctx.measureText(row).width <= w - 70)
                )
                    break;
            }
            rows.forEach((row, i) =>
                ctx.fillText(
                    row,
                    w / 2,
                    h / 2 + (i - (rows.length - 1) / 2) * size * 1.02 + 6,
                ),
            );
        }),
    }));
    useEffect(
        () => () => {
            map.dispose();
            shape.dispose();
        },
        [map, shape],
    );
    const group = useRef<Group>(null);
    useFrame(({ clock }, dt) => {
        const { chase } = street.run;
        const own = group.current;
        if (!own || !chase?.item) return;
        // It rolls down when the question is asked, and flies up when you run into it.
        own.scale.y += (1 - own.scale.y) * (street.calm ? 1 : ease(7, dt));
        const hit =
            chase.s > chase.item.at - 0.5 &&
            Math.abs(chase.x - (lane - 1) * LANE) < LANE / 2;
        const swing = hit
            ? -1.5
            : street.calm
              ? 0
              : Math.sin(clock.elapsedTime * 2 + lane) * 0.05;
        own.rotation.x += (swing - own.rotation.x) * ease(9, dt);
    });
    return (
        <group
            ref={group}
            position={[(lane - 1) * LANE, 2.84, 0]}
            scale-y={0.05}
        >
            <mesh geometry={shape} position-y={-0.68}>
                <meshBasicMaterial map={map} side={2} />
            </mesh>
        </group>
    );
}

/** The street that never ends: a few pieces that are laid down again and again, and what hangs over it. */
export function Track({ street }: Props) {
    useHud(street);
    const { run } = street;
    const { cloth } = street.materials;
    const [parts] = useState(() => ({
        pieces: Array.from({ length: KINDS }, (_, i) => buildPiece(i)),
        forks: buildForks(),
        rope: buildRope(),
        shroud: buildShroud(),
    }));
    const root = useRef<Group>(null);
    const pieces = useRef<(Mesh | null)[]>([]);
    useFrame(() => {
        const { chase } = run;
        if (!root.current) return;
        root.current.visible = !!chase;
        if (!chase) return;
        const first = Math.floor(chase.s / PIECE.long) - 1;
        pieces.current.forEach((piece, i) => {
            if (!piece) return;
            // Every kind keeps its turn, so nothing jumps while you look.
            const n = first + ((((i - first) % SHOWN) + SHOWN) % SHOWN);
            piece.position.set(
                TRACK.x,
                TRACK.y - n * PIECE.drop,
                TRACK.z - n * PIECE.long,
            );
        });
    });
    const item = run.chase?.item;
    const at = item && {
        x: TRACK.x,
        y: TRACK.y + heightAt(item.at),
        z: TRACK.z - item.at,
    };
    return (
        <group ref={root}>
            {Array.from({ length: SHOWN }, (_, i) => (
                <mesh
                    key={i}
                    ref={(mesh) => {
                        pieces.current[i] = mesh;
                    }}
                    geometry={parts.pieces[i % KINDS]}
                    material={cloth}
                    frustumCulled={false}
                    receiveShadow
                />
            ))}
            {item?.kind === 'road' && at && (
                <group key={item.at} position={[at.x, at.y, at.z]}>
                    <mesh geometry={parts.rope} material={cloth} />
                    {item.order.map((answer, lane) => (
                        <Towel
                            key={lane}
                            street={street}
                            lane={lane}
                            color={CLOTHS[lane]}
                            text={item.own.answers[answer].text}
                        />
                    ))}
                </group>
            )}
            {item?.kind === 'fork' && at && (
                <>
                    <mesh
                        geometry={parts.forks[item.own.id]}
                        material={cloth}
                        position={[at.x, at.y, at.z]}
                        castShadow
                    />
                    <At
                        at={() =>
                            run.chase?.stuck === undefined
                                ? undefined
                                : {
                                      ...at,
                                      x:
                                          at.x +
                                          (item.own.right === 'left'
                                              ? 2.6
                                              : -2.6),
                                      y: at.y - 0.3,
                                      z: at.z - 1.7,
                                  }
                        }
                    >
                        <mesh geometry={parts.forks.dead} material={cloth} />
                    </At>
                </>
            )}
            <At
                at={() =>
                    run.chase?.covered
                        ? { ...run.walk.you, y: run.walk.you.y }
                        : undefined
                }
            >
                <mesh geometry={parts.shroud} material={cloth} />
            </At>
        </group>
    );
}
