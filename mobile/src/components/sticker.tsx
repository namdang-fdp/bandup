import type { ReactNode } from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

// The drawings of components/sticker.tsx of the site.
const drawings = {
    flame: (
        <>
            <Path
                d="M25 4c1 8 13 13 13 26 0 9-6 15-14 15S10 39 10 30c0-6 3-9 5-14 3 2 4 4 5 7 3-5 5-11 5-19z"
                fill="#ff8a3d"
            />
            <Path
                d="M24.5 25c3 4 6 6 6 11 0 4-3 6.5-6.5 6.5S17.5 40 17.5 36c0-4 4-6 7-11z"
                fill="#ffd75e"
                stroke="none"
            />
        </>
    ),
    trophy: (
        <>
            <Path
                d="M13 11H5c0 9 4 13 10 13M35 11h8c0 9-4 13-10 13"
                fill="none"
            />
            <Path d="M12 6h24v13c0 8-5 13-12 13S12 27 12 19z" fill="#ffd75e" />
            <Path d="M21 32h6v6h-6z" fill="#f0b429" />
            <Path d="M14 38h20v5H14z" fill="#ba4374" />
            <Path d="M18 11v8" fill="none" stroke="#fffaf7" />
        </>
    ),
    target: (
        <>
            <Circle cx="22" cy="26" r="18" fill="#fffaf7" />
            <Circle cx="22" cy="26" r="11" fill="#ef6a9b" />
            <Circle cx="22" cy="26" r="4" fill="#fffaf7" />
            <Path d="M22 26 38 10" fill="none" />
            <Path d="M36 12V6l5-3v5h5l-3 5h-6z" fill="#ffd75e" />
        </>
    ),
    chart: (
        <>
            <Path d="M5 28h10v15H5z" fill="#9ad8c2" />
            <Path d="M19 18h10v25H19z" fill="#ffd75e" />
            <Path d="M33 6h10v37H33z" fill="#ef6a9b" />
        </>
    ),
    clock: (
        <>
            <Circle cx="24" cy="25" r="19" fill="#a9c8ff" />
            <Circle cx="24" cy="25" r="12.5" fill="#fffaf7" stroke="none" />
            <Path d="M24 17v8l6 4" fill="none" />
        </>
    ),
    calendar: (
        <>
            <Rect x="5" y="9" width="38" height="34" rx="5" fill="#fffaf7" />
            <Path
                d="M5 19v-5a5 5 0 0 1 5-5h28a5 5 0 0 1 5 5v5z"
                fill="#ef6a9b"
            />
            <Path d="M15 4v9M33 4v9" fill="none" />
            <Path
                d="m16 31 6 5 10-10"
                fill="none"
                stroke="#2f9e6d"
                strokeWidth="5"
            />
        </>
    ),
    cards: (
        <>
            <Path
                d="m18 5 22 5a3 3 0 0 1 2 4l-5 22a3 3 0 0 1-4 2z"
                fill="#ef6a9b"
            />
            <Rect x="6" y="9" width="25" height="33" rx="4" fill="#fffaf7" />
            <Path d="m13 31 5.5-14L24 31M15 26.5h7" fill="none" />
        </>
    ),
    paper: (
        <>
            <Path d="M10 4h20l9 9v31H10z" fill="#fffaf7" />
            <Path d="M30 4v9h9" fill="#a9c8ff" />
            <Path
                d="m17 29 5 5 10-11"
                fill="none"
                stroke="#2f9e6d"
                strokeWidth="5"
            />
        </>
    ),
    voice: (
        <>
            <Path
                d="M8 6h32a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H24l-10 9v-9H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z"
                fill="#9ad8c2"
            />
            <Path d="M14 17v6M21 13v14M28 16v8M35 18v4" fill="none" />
        </>
    ),
    bolt: <Path d="M28 3 9 27h12l-3 18 21-26H27z" fill="#ffd75e" />,
} satisfies Record<string, ReactNode>;
export type StickerName = keyof typeof drawings;

/** A small picture of what something is about. The words next to it say the same. */
export const Sticker = ({
    name,
    size = 40,
    faded,
}: {
    name: StickerName;
    size?: number;
    faded?: boolean;
}) => (
    <Svg
        width={size}
        height={size}
        viewBox="-1 -1 50 50"
        opacity={faded ? 0.35 : 1}
        importantForAccessibility="no-hide-descendants"
    >
        <G
            stroke="#351d2d"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {drawings[name]}
        </G>
    </Svg>
);
