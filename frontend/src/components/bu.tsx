import { cn } from '@/lib/utils';
import './bu.css';

const ink = '#351d2d';
const line = {
    fill: 'none',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
} as const;

function Ear({ x, top, color, inner }: Record<string, string | number>) {
    const d = `M${x} 124 V${top}`;
    return (
        <g className="bu-ear">
            <path d={d} {...line} stroke={ink} strokeWidth={49} />
            <path d={d} {...line} stroke={color as string} strokeWidth={31} />
            {inner && (
                <path
                    d={`M${x} 106 V58`}
                    {...line}
                    stroke={inner as string}
                    strokeWidth={15}
                />
            )}
        </g>
    );
}

/** The mascot from design/system/assets/Mascot/bu-hello.svg, drawn inline so its parts can move. */
export function Bu({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 264 256"
            aria-hidden="true"
            className={cn('bu', className)}
        >
            <g className="bu-body">
                <Ear x={84} top={46} color="#fffaf7" inner="#ffe7f0" />
                <Ear x={172} top={32} color="#ba4374" />
                <path
                    d="M48 172 C48 118 82 100 128 100 C174 100 208 118 208 172 C208 216 174 238 128 238 C82 238 48 216 48 172 Z"
                    fill="#fffaf7"
                    stroke={ink}
                    strokeWidth={9}
                    strokeLinejoin="round"
                />
                {[80, 176].map((x) => (
                    <ellipse
                        key={x}
                        cx={x}
                        cy={190}
                        rx={13}
                        ry={8}
                        fill="#f2a3c0"
                    />
                ))}
                {[104, 152].map((x) => (
                    <g key={x} className="bu-eye">
                        <ellipse cx={x} cy={166} rx={9} ry={12} fill={ink} />
                        <circle cx={x + 3} cy={161} r={3.5} fill="#fff" />
                    </g>
                ))}
                <path
                    d="M121 184 h14 a3 3 0 0 1 2 5 l-7 6 a2 2 0 0 1-4 0 l-7-6 a3 3 0 0 1 2-5z"
                    fill="#ba4374"
                />
                <path
                    d="M116 196 Q122 203 128 196 Q134 203 140 196"
                    {...line}
                    stroke={ink}
                    strokeWidth={6}
                />
                <g className="bu-paw">
                    <ellipse
                        cx={218}
                        cy={148}
                        rx={19}
                        ry={17.1}
                        fill="#fffaf7"
                        stroke={ink}
                        strokeWidth={8}
                    />
                    <ellipse
                        cx={218}
                        cy={150.8}
                        rx={8}
                        ry={6.5}
                        fill="#f2a3c0"
                    />
                    {[210.8, 218, 225.2].map((x) => (
                        <circle key={x} cx={x} cy={140} r={3} fill="#f2a3c0" />
                    ))}
                </g>
                <g className="bu-wave" {...line} stroke={ink} strokeWidth={5}>
                    <path d="M230 112 Q242 122 241 136" />
                    <path d="M240 100 Q254 116 253 136" />
                </g>
            </g>
        </svg>
    );
}
