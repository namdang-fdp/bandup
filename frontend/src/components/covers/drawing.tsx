import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Drawn like Bu: one dark outline and flat colours.
export const ink = '#351d2d';
export const cream = '#fffaf7';
export const pink = '#ef6a9b';
export const yellow = '#ffd75e';
export const mint = '#9ad8c2';
export const blue = '#a9c8ff';
export const orange = '#ff8a3d';

/** The head of Bu, 256 wide and high. */
export const Bu = ({ fur = cream, ear = '#ba4374', ...place }) => (
    <g strokeWidth="9" {...place}>
        <path d="M84 124V46" strokeWidth="49" />
        <path d="M84 124V46" stroke={fur} strokeWidth="31" />
        <path d="M172 124V46" strokeWidth="49" />
        <path d="M172 124V46" stroke={ear} strokeWidth="31" />
        <path
            d="M48 172c0-54 34-72 80-72s80 18 80 72c0 44-34 66-80 66s-80-22-80-66z"
            fill={fur}
        />
        <g stroke="none">
            <ellipse cx="80" cy="190" rx="13" ry="8" fill="#f2a3c0" />
            <ellipse cx="176" cy="190" rx="13" ry="8" fill="#f2a3c0" />
            <ellipse cx="104" cy="166" rx="9" ry="12" fill={ink} />
            <ellipse cx="152" cy="166" rx="9" ry="12" fill={ink} />
            <path
                d="M121 184h14a3 3 0 0 1 2 5l-7 6a2 2 0 0 1-4 0l-7-6a3 3 0 0 1 2-5z"
                fill="#ba4374"
            />
        </g>
        <path d="M116 196q6 7 12 0 6 7 12 0" fill="none" strokeWidth="6" />
    </g>
);

/** Bu with headphones on. */
export const listeningBu = (
    <g transform="translate(76 10) scale(.66)">
        <Bu />
        <path d="M44 162C44 78 212 78 212 162" fill="none" strokeWidth="24" />
        <path
            d="M44 162C44 78 212 78 212 162"
            fill="none"
            stroke={yellow}
            strokeWidth="11"
        />
        <g strokeWidth="8" fill={pink}>
            <rect x="22" y="146" width="34" height="58" rx="15" />
            <rect x="200" y="146" width="34" height="58" rx="15" />
        </g>
    </g>
);

/** A picture of 320 by 180 on a flat ground. */
export type Scene = { ground: string; art: ReactNode };

/** The same number for the same id. The end of a UUID v7 is random, its beginning is the time. */
export const numberOf = (id: string) => parseInt(id.slice(-4), 16) || 0;

/** Fills what it is put in. Only decoration: the title is next to it. */
export function Drawing({
    ground,
    className,
    children,
}: {
    ground: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <svg
            aria-hidden
            viewBox="0 0 320 180"
            preserveAspectRatio="xMidYMid slice"
            className={cn(
                'ease-smooth-out absolute inset-0 size-full transition-transform duration-250 group-hover:scale-104 motion-reduce:transition-none',
                className,
            )}
            style={{ background: ground }}
            stroke={ink}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {children}
        </svg>
    );
}

/** A small cover in front of a title. */
export const Thumbnail = ({ children }: { children: ReactNode }) => (
    <span className="relative block h-12 w-16 shrink-0 overflow-hidden rounded-xl md:h-16 md:w-26 md:rounded-2xl">
        {children}
    </span>
);
