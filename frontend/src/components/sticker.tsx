import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Drawn like Bu: one dark outline and flat colours, so they sit next to the mascot.
const ink = '#351d2d';

const drawings = {
    flame: (
        <>
            <path
                d="M25 4c1 8 13 13 13 26 0 9-6 15-14 15S10 39 10 30c0-6 3-9 5-14 3 2 4 4 5 7 3-5 5-11 5-19z"
                fill="#ff8a3d"
            />
            <path
                d="M24.5 25c3 4 6 6 6 11 0 4-3 6.5-6.5 6.5S17.5 40 17.5 36c0-4 4-6 7-11z"
                fill="#ffd75e"
                stroke="none"
            />
        </>
    ),
    trophy: (
        <>
            <path
                d="M13 11H5c0 9 4 13 10 13M35 11h8c0 9-4 13-10 13"
                fill="none"
            />
            <path d="M12 6h24v13c0 8-5 13-12 13S12 27 12 19z" fill="#ffd75e" />
            <path d="M21 32h6v6h-6z" fill="#f0b429" />
            <path d="M14 38h20v5H14z" fill="#ba4374" />
            <path d="M18 11v8" fill="none" stroke="#fffaf7" />
        </>
    ),
    target: (
        <>
            <circle cx="22" cy="26" r="18" fill="#fffaf7" />
            <circle cx="22" cy="26" r="11" fill="#ef6a9b" />
            <circle cx="22" cy="26" r="4" fill="#fffaf7" />
            <path d="M22 26 38 10" fill="none" />
            <path d="M36 12V6l5-3v5h5l-3 5h-6z" fill="#ffd75e" />
        </>
    ),
    chart: (
        <>
            <path d="M5 28h10v15H5z" fill="#9ad8c2" />
            <path d="M19 18h10v25H19z" fill="#ffd75e" />
            <path d="M33 6h10v37H33z" fill="#ef6a9b" />
        </>
    ),
    medal: (
        <>
            <path d="M12 3h10l6 16-8 5z" fill="#ef6a9b" />
            <path d="M36 3H26l-6 16 8 5z" fill="#ba4374" />
            <circle cx="24" cy="31" r="13" fill="#ffd75e" />
            <path
                d="m24 24 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z"
                fill="#fffaf7"
                strokeWidth="2"
            />
        </>
    ),
    clock: (
        <>
            <circle cx="24" cy="25" r="19" fill="#a9c8ff" />
            <circle cx="24" cy="25" r="12.5" fill="#fffaf7" stroke="none" />
            <path d="M24 17v8l6 4" fill="none" />
        </>
    ),
    calendar: (
        <>
            <rect x="5" y="9" width="38" height="34" rx="5" fill="#fffaf7" />
            <path
                d="M5 19v-5a5 5 0 0 1 5-5h28a5 5 0 0 1 5 5v5z"
                fill="#ef6a9b"
            />
            <path d="M15 4v9M33 4v9" fill="none" />
            <path
                d="m16 31 6 5 10-10"
                fill="none"
                stroke="#2f9e6d"
                strokeWidth="5"
            />
        </>
    ),
    cards: (
        <>
            <path
                d="m18 5 22 5a3 3 0 0 1 2 4l-5 22a3 3 0 0 1-4 2z"
                fill="#ef6a9b"
            />
            <rect x="6" y="9" width="25" height="33" rx="4" fill="#fffaf7" />
            <path d="m13 31 5.5-14L24 31M15 26.5h7" fill="none" />
        </>
    ),
    paper: (
        <>
            <path d="M10 4h20l9 9v31H10z" fill="#fffaf7" />
            <path d="M30 4v9h9" fill="#a9c8ff" />
            <path
                d="m17 29 5 5 10-11"
                fill="none"
                stroke="#2f9e6d"
                strokeWidth="5"
            />
        </>
    ),
    voice: (
        <>
            <path
                d="M8 6h32a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H24l-10 9v-9H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z"
                fill="#9ad8c2"
            />
            <path d="M14 17v6M21 13v14M28 16v8M35 18v4" fill="none" />
        </>
    ),
    bolt: <path d="M28 3 9 27h12l-3 18 21-26H27z" fill="#ffd75e" />,
} satisfies Record<string, ReactNode>;

export type StickerName = keyof typeof drawings;

/** A small picture of what something is about. The words next to it say the same. */
export const Sticker = ({
    name,
    className,
}: {
    name: StickerName;
    className?: string;
}) => (
    <svg
        aria-hidden
        viewBox="0 0 48 48"
        className={cn('size-10 shrink-0 overflow-visible', className)}
        stroke={ink}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        {drawings[name]}
    </svg>
);
