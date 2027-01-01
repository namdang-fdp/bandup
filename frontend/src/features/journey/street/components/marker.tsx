import { useRef } from 'react';
import { MathUtils } from 'three';
import type { Point } from '../chapter';
import type { StreetState } from '../engine/state';
import { useFrames } from '../hooks/use-frames';

/** Pixels kept free for what is written at the edges. */
const EDGE = { x: 56, top: 130, bottom: 110 };

/** An arrow over the one you have to go to. At the edge of the picture it shows the way there. */
export function Marker({ street }: { street: StreetState }) {
    const box = useRef<HTMLDivElement>(null);
    const arrow = useRef<HTMLDivElement>(null);
    useFrames(() => {
        const own = box.current;
        if (!own || !arrow.current) return;
        const to: Point | undefined = street.run.mark;
        const spot = to && street.project(to);
        own.style.visibility = spot ? 'visible' : 'hidden';
        if (!spot) return;
        const x = MathUtils.clamp(spot.x, EDGE.x, innerWidth - EDGE.x);
        const y = MathUtils.clamp(spot.y, EDGE.top, innerHeight - EDGE.bottom);
        const seen = x === spot.x && y === spot.y;
        const turn = seen ? 0 : Math.atan2(x - spot.x, spot.y - y);
        own.style.transform = `translate(${x}px, ${y}px)`;
        arrow.current.style.rotate = `${turn}rad`;
    });
    return (
        <div
            ref={box}
            aria-hidden
            className="pointer-events-none invisible absolute top-0 left-0 z-[9]"
        >
            <div ref={arrow} className="absolute -top-12 -left-6 size-12">
                <svg
                    viewBox="0 0 48 48"
                    className="size-full motion-safe:animate-bounce"
                >
                    <path
                        d="M17 5h14v17h10L24 43 7 22h10z"
                        fill="#fbd452"
                        stroke="#351d2d"
                        strokeWidth={3.5}
                        strokeLinejoin="round"
                    />
                </svg>
            </div>
        </div>
    );
}
