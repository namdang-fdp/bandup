import type { ReactNode } from 'react';
import type { Scene } from '../stores/room-preferences';

// Drawn here like Bu and the stickers: flat colours, one dark outline. No picture to load.
const ink = '#351d2d';

/** The same spots every time, spread without a pattern the eye finds. */
const spots = (count: number, width: number, height: number) =>
    Array.from({ length: count }, (_, i) => ({
        x: (i * 137.5) % width,
        y: (i * 0.7548 * height) % height,
        size: 1 + ((i * 7) % 5) / 4,
    }));

const pictures: Record<Exclude<Scene, 'none'>, ReactNode> = {
    rain: (
        <>
            <rect width="800" height="320" fill="#b9cbe0" />
            <path
                d="M0 230q120-50 240-14t250-18 310 20v102H0z"
                fill="#8fa9c4"
            />
            <path
                d="M0 268q150-36 320-8t480-10v70H0z"
                fill="#6f8bab"
                stroke={ink}
                strokeWidth="3"
            />
            <g fill="#e8eff8" stroke={ink} strokeWidth="3">
                <path d="M70 74q6-30 38-26 14-26 44-12 30-6 34 24 26 6 18 30H64q-14-12 6-16z" />
                <path d="M560 54q6-28 36-24 16-24 44-10 28-4 32 22 24 6 16 28H554q-14-10 6-16z" />
            </g>
            <g stroke="#f7fbff" strokeWidth="3" strokeLinecap="round">
                {spots(46, 800, 300).map(({ x, y, size }) => (
                    <path key={x} d={`M${x} ${y}l${-4 * size} ${12 * size}`} />
                ))}
            </g>
        </>
    ),
    cafe: (
        <>
            <rect width="800" height="320" fill="#f6dcc0" />
            <rect y="236" width="800" height="84" fill="#c98d62" />
            <path d="M0 236h800" stroke={ink} strokeWidth="3" />
            {[120, 330, 540, 750].map((x) => (
                <g key={x} stroke={ink} strokeWidth="3">
                    <path d={`M${x} 0v44`} />
                    <path
                        d={`M${x - 34} 78q4-34 34-34t34 34z`}
                        fill="#ef6a9b"
                    />
                    <circle cx={x} cy="84" r="9" fill="#ffe9a8" />
                </g>
            ))}
            <g stroke={ink} strokeWidth="3" fill="#fffaf7">
                <path d="M96 196h74v30q0 22-22 22h-30q-22 0-22-22z" />
                <path d="M170 204h10q14 0 14 14t-14 14h-12" fill="none" />
                <path d="M80 252h108" strokeLinecap="round" />
                <path
                    d="M116 182q-8-12 0-22t0-22M146 182q-8-12 0-22t0-22"
                    fill="none"
                    strokeLinecap="round"
                />
            </g>
            <g stroke={ink} strokeWidth="3">
                <path d="M620 250V178q0-6 6-6h22v78z" fill="#7fb7a3" />
                <path d="M648 250v-86q0-6 6-6h20v92z" fill="#ffd75e" />
                <path d="M676 250l18-84 24 6-16 78z" fill="#9f8fd8" />
            </g>
        </>
    ),
    night: (
        <>
            <rect width="800" height="320" fill="#3a3566" />
            {spots(40, 800, 210).map(({ x, y, size }) => (
                <circle key={x} cx={x} cy={y} r={size} fill="#fff4cf" />
            ))}
            <path
                d="M652 40a44 44 0 1 0 40 66 36 36 0 0 1-40-66z"
                fill="#ffe08a"
                stroke={ink}
                strokeWidth="3"
            />
            <path d="M0 250q110-64 230-30t230-22 340 34v88H0z" fill="#5a5391" />
            <path
                d="M0 284q160-40 330-14t470-16v66H0z"
                fill="#2a2550"
                stroke={ink}
                strokeWidth="3"
            />
            <g stroke={ink} strokeWidth="3">
                <path d="M96 276v-38l28-24 28 24v38z" fill="#6f66ab" />
                <path d="M116 276v-20h16v20z" fill="#ffe08a" />
            </g>
        </>
    ),
    dawn: (
        <>
            <rect width="800" height="320" fill="#ffe3cf" />
            <rect width="800" height="150" fill="#ffd0d6" opacity="0.7" />
            <circle
                cx="610"
                cy="206"
                r="62"
                fill="#ffd75e"
                stroke={ink}
                strokeWidth="3"
            />
            <path
                d="M0 232q130-70 270-26t260-22 270 40v96H0z"
                fill="#f3a9bd"
                stroke={ink}
                strokeWidth="3"
            />
            <path
                d="M0 278q170-44 340-14t460-20v76H0z"
                fill="#9ccfa8"
                stroke={ink}
                strokeWidth="3"
            />
            <path
                d="M120 84q12-14 24 0 12-14 24 0M190 60q10-12 20 0 10-12 20 0"
                fill="none"
                stroke={ink}
                strokeWidth="3"
                strokeLinecap="round"
            />
        </>
    ),
};

/** Fills the box around it, behind everything else there. */
export const SceneView = ({ name }: { name: Scene }) =>
    name === 'none' ? (
        <div aria-hidden className="bg-brand-soft absolute inset-0" />
    ) : (
        <svg
            aria-hidden
            viewBox="0 0 800 320"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 size-full"
        >
            {pictures[name]}
        </svg>
    );
