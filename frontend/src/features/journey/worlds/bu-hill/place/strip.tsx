import { useRef } from 'react';
import { plate } from '@/features/town/components/plate';
import type { Text } from '../../../data/types';
import { useFrames } from '../../../street/hooks/use-frames';
import { LOOKS } from './hill';
import { useText } from './panels';
import { HOUSE_IDS, TERRACES, upHill, YARD } from './spots';

const W = 236;
const H = 62;
const at = (x: number) => 10 + upHill(x) * (W - 20);
const high = (x: number) => H - 9 - upHill(x) * 26;

/** The hill from the side, with Bu and the rain on it: how far it has climbed, without a clock. */
export function Strip({
    you,
    rain,
    label,
}: {
    you: () => number;
    rain: () => number | undefined;
    label: Text;
}) {
    const say = useText();
    const dot = useRef<SVGGElement>(null);
    const cloud = useRef<SVGGElement>(null);
    const wet = useRef<SVGRectElement>(null);
    useFrames(() => {
        const x = you();
        dot.current?.setAttribute(
            'transform',
            `translate(${at(x)} ${high(x) - 7})`,
        );
        const front = rain();
        if (!cloud.current || !wet.current) return;
        cloud.current.style.visibility = wet.current.style.visibility =
            front === undefined ? 'hidden' : 'visible';
        if (front === undefined) return;
        cloud.current.setAttribute('transform', `translate(${at(front)} 12)`);
        wet.current.setAttribute('width', String(Math.max(0, at(front))));
    });
    return (
        <div
            data-written
            className={`${plate} pointer-events-none absolute top-20 left-4 z-10 bg-[#fff4e6] px-2 pt-1.5 pb-1 text-[#351d2d]`}
        >
            <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden>
                <path
                    d={`M0 ${H} L0 ${high(YARD.x0)} L${at(YARD.x1)} ${high(YARD.x1)} L${W} ${high(40)} L${W} ${H}Z`}
                    fill="#8dbb84"
                    stroke="#351d2d"
                    strokeWidth={2}
                />
                <rect
                    ref={wet}
                    x={0}
                    y={0}
                    height={H}
                    width={0}
                    fill="#5f7fc4"
                    opacity={0.38}
                />
                {HOUSE_IDS.map((id) => {
                    const x = at((TERRACES[id].x0 + TERRACES[id].x1) / 2);
                    const y = high((TERRACES[id].x0 + TERRACES[id].x1) / 2);
                    return (
                        <g key={id} transform={`translate(${x} ${y})`}>
                            <path
                                d="M-11 2V-12L0-21L11-12V2Z"
                                fill={LOOKS[id].wall}
                                stroke="#351d2d"
                                strokeWidth={2}
                            />
                            <text
                                y={-1}
                                textAnchor="middle"
                                fontSize={13}
                                fontWeight={800}
                                fill="#351d2d"
                            >
                                {id}
                            </text>
                        </g>
                    );
                })}
                <g ref={cloud}>
                    <path
                        d="M-16 6a7 7 0 0 1 2-13a10 10 0 0 1 19-1a7 7 0 0 1 8 14z"
                        fill="#6d7ba8"
                        stroke="#351d2d"
                        strokeWidth={2}
                    />
                    {[-9, -1, 7].map((x) => (
                        <path
                            key={x}
                            d={`M${x} 11l-3 8`}
                            stroke="#3f5fae"
                            strokeWidth={2.4}
                            strokeLinecap="round"
                        />
                    ))}
                </g>
                <g ref={dot}>
                    <circle
                        r={6}
                        fill="#ba4374"
                        stroke="#fff"
                        strokeWidth={2.5}
                    />
                </g>
            </svg>
            <p className="text-center text-base leading-tight">{say(label)}</p>
        </div>
    );
}
