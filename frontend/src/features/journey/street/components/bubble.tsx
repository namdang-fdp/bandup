import { useRef } from 'react';
import { plate } from '@/features/town/components/plate';
import { NAMES } from '../../data/cast';
import type { Point } from '../chapter';
import type { StreetState } from '../engine/state';
import type { Said } from '../engine/talk';
import { useFrames } from '../hooks/use-frames';
import {
    outside,
    placeBelow,
    placeBubble,
    tail,
    type Round,
} from '../logic/bubble';

type BubbleProps = {
    said: Said;
    street: StreetState;
    /** Shows the Vietnamese too. */
    meaning: boolean;
};

/** As big as the heads are, in metres. Bu's ears may be covered, the face may not. */
const HEAD = 0.36;
export function Bubble({ said, street, meaning }: BubbleProps) {
    const { line, from } = said;
    const { run } = street;
    const box = useRef<HTMLDivElement>(null);
    const point = useRef<SVGPathElement>(null);
    const last = useRef<number>(undefined);
    useFrames(() => {
        const own = box.current;
        if (!own) return;
        const round = (
            spot: Point | undefined,
            size: number,
        ): Round | undefined => {
            const at = spot && street.project(spot);
            return at && { x: at.x, y: at.y, r: at.metre * size };
        };
        const { you } = run.walk;
        const bu = round({ ...you, y: you.y + you.air + 0.69 }, HEAD);
        const others = [...street.heads].map(([who, head]) => ({
            who,
            seen: head.seen,
            face: round(head, HEAD),
        }));
        // A neighbour: `from` is over the head.
        const other = from && round({ ...from, y: from.y - 0.58 }, HEAD);
        const speaker = from
            ? other
            : line.who === 'bu'
              ? bu
              : others.find(({ who }) => who === line.who)?.face;
        if (!speaker) {
            own.style.visibility = 'hidden';
            return;
        }
        const seen = [
            bu,
            ...others.flatMap(({ seen, face }) => (seen ? [face] : [])),
            other,
        ];
        const bubble = { w: own.offsetWidth, h: own.offsetHeight };
        const view = { w: innerWidth, h: innerHeight };
        const written = [...document.querySelectorAll('[data-written]')].map(
            (each) => {
                const { left, right, top, bottom } =
                    each.getBoundingClientRect();
                return { x0: left, x1: right, y0: top, y1: bottom };
            },
        );
        // The picture is what Bu looks at, so the words stand under it.
        const below = line.who === 'bu' && outside(speaker, view);
        own.toggleAttribute('data-below', below);
        if (below) {
            const { x0, y0 } = placeBelow({ bubble, view, written });
            own.style.transform = `translate(${x0}px, ${y0}px)`;
            own.style.visibility = 'visible';
            point.current?.removeAttribute('d');
            return;
        }
        const rect = placeBubble({
            bubble,
            view,
            speaker,
            faces: seen.filter((face) => !!face && face !== speaker) as Round[],
            things: (run.things?.() ?? [])
                .map(({ size, ...thing }) => round(thing, size))
                .filter((thing) => !!thing),
            written,
            last: last.current,
        });
        last.current = rect.spot;
        own.style.transform = `translate(${rect.x0}px, ${rect.y0}px)`;
        own.style.visibility = 'visible';
        point.current?.setAttribute('d', tail(rect, speaker));
    });
    const color = line.who === 'bu' ? '#ffe3ee' : '#ffffff';
    return (
        <div
            ref={box}
            data-bubble={line.who}
            className="group pointer-events-none invisible absolute top-0 left-0 z-10 w-max max-w-84 text-[#351d2d] data-below:max-w-2xl"
        >
            <div className="journey-pop">
                <p
                    className={`${plate} px-3 pt-2 pb-2 text-lg leading-snug group-data-below:px-5 group-data-below:py-3 group-data-below:text-center group-data-below:text-2xl`}
                    style={{ background: color }}
                >
                    <span className="mr-1.5 text-sm text-[#ba4374]">
                        {NAMES[line.who]}
                    </span>
                    {line.en}
                    {meaning && line.vi && (
                        <span
                            lang="vi"
                            className="mt-0.5 block text-base leading-snug font-medium group-data-below:text-lg"
                        >
                            {line.vi}
                        </span>
                    )}
                </p>
                <svg
                    aria-hidden
                    className="absolute top-0 left-0 size-full overflow-visible"
                >
                    <path
                        ref={point}
                        fill={color}
                        stroke="#351d2d"
                        strokeWidth={2}
                        strokeLinejoin="round"
                    />
                </svg>
            </div>
        </div>
    );
}
