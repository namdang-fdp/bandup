/** The back of the ticket: eight pieces, and on them a station with somebody who waits. */
import { useId } from 'react';
import { cn } from '@/lib/utils';
import { PIECES } from '../logic/game';

const [W, H] = [800, 360];
const COLS = 4;
/** Torn edges: how far each corner and middle is away from a straight line. */
const TEAR = [0, 9, -7, 5, -10, 8, -5, 11, -8, 6, -4, 10];
const x = (col: number, row: number) =>
    (col * W) / COLS + (col % COLS ? TEAR[(col * 3 + row * 5) % 12] : 0);
const y = (col: number, row: number) =>
    (row * H) / 2 + (row % 2 ? TEAR[(col * 7 + 2) % 12] : 0);

/** The shape of piece `i`. Neighbours share their edge, point by point. */
function shape(i: number) {
    const [col, row] = [i % COLS, Math.floor(i / COLS)];
    const down = (c: number): [number, number][] =>
        [0, 1, 2, 3, 4].map((k) => {
            const inner = c % COLS ? TEAR[(c * 5 + row * 3 + k) % 12] : 0;
            return [
                k % 4 ? (c * W) / COLS + inner : x(c, row + k / 4),
                k % 4 ? ((row + k / 4) * H) / 2 : y(c, row + k / 4),
            ];
        });
    const across = (r: number): [number, number][] =>
        [1, 2, 3].map((k) => [
            ((col + k / 4) * W) / COLS,
            (r * H) / 2 + (r % 2 ? TEAR[(col * 4 + k) % 12] : 0),
        ]);
    return [
        ...across(row),
        ...down(col + 1),
        ...across(row + 1).toReversed(),
        ...down(col).toReversed(),
    ]
        .map((point) => point.map(Math.round).join())
        .join(' ');
}

/** Drawn with one pen, as on the backs of all eight pieces. */
const Drawing = () => (
    <g
        fill="none"
        stroke="#4a2136"
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <rect
            x={16}
            y={16}
            width={W - 32}
            height={H - 32}
            rx={18}
            strokeWidth={4}
            strokeDasharray="2 12"
        />
        {/* The station and its clock */}
        <path d="M120 290V150h250v140M96 152l150-88 150 88z" />
        <circle cx={246} cy={118} r={22} />
        <path d="M246 118v-13M246 118l-9 8" strokeWidth={5} />
        <path d="M205 290v-78q41-34 82 0v78" />
        <path d="M145 190h34v40h-34zM312 190h34v40h-34z" />
        {/* The long roof in front, on posts */}
        <path d="M370 176h320l34 30H370" />
        <path
            d="M384 206q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0q14 16 28 0"
            strokeWidth={4}
        />
        <path d="M430 216v74M660 216v74" />
        {/* Somebody waits there, with a small case */}
        <circle cx={552} cy={232} r={11} />
        <path
            d="M539 224q13-15 27 0M552 243v26M552 250l-13 13M552 250l13 12M552 269l-8 21M552 269l8 21"
            strokeWidth={5}
        />
        <path d="M570 270h24v20h-24zM577 270v-7h10v7" strokeWidth={4} />
        {/* The platform and the rails */}
        <path d="M60 290h680" />
        <path d="M44 316h712M44 334h712" strokeWidth={4} />
        <path
            d="M90 312l-10 26M170 312l-8 26M250 312l-6 26M330 312l-3 26M410 312v26M490 312l3 26M570 312l6 26M650 312l8 26M724 312l10 26"
            strokeWidth={4}
        />
        {/* A moon, and smoke of a train that is not there yet */}
        <path d="M690 62a30 30 0 1 0 26 44a26 26 0 0 1-26-44z" />
        <path d="M452 110q18-26 40-8q22-22 40 2q24-8 26 16" strokeWidth={4} />
    </g>
);

/** As much of it as lies there. `only` shows a single piece. */
export function Ticket({
    n = PIECES,
    only,
    className,
}: {
    /** The pieces that lie there, in any order, or how many. */
    n?: number | readonly number[];
    only?: number;
    className?: string;
}) {
    const id = useId();
    const list =
        only !== undefined
            ? [only]
            : typeof n === 'number'
              ? Array.from({ length: n }, (_, i) => i)
              : n;
    const [col, row] = [(only ?? 0) % COLS, Math.floor((only ?? 0) / COLS)];
    return (
        <svg
            aria-hidden
            viewBox={
                only === undefined
                    ? `-8 -8 ${W + 16} ${H + 16}`
                    : `${(col * W) / COLS - 16} ${(row * H) / 2 - 16} ${W / COLS + 32} ${H / 2 + 32}`
            }
            className={cn('block', className)}
        >
            {only === undefined && (
                <rect
                    width={W}
                    height={H}
                    rx={10}
                    fill="#00000018"
                    stroke="#4a2136"
                    strokeWidth={3}
                    strokeDasharray="10 10"
                />
            )}
            {list.map((i) => (
                <g
                    key={i}
                    className={only === undefined ? 'animate-enter' : ''}
                >
                    <clipPath id={`${id}-${i}`}>
                        <polygon points={shape(i)} />
                    </clipPath>
                    <g clipPath={`url(#${id}-${i})`}>
                        <rect width={W} height={H} fill="#fbc94b" />
                        <Drawing />
                    </g>
                    <polygon
                        points={shape(i)}
                        fill="none"
                        stroke="#4a2136"
                        strokeWidth={3}
                        strokeLinejoin="round"
                    />
                </g>
            ))}
        </svg>
    );
}
