import { useId } from 'react';
import { cn } from '@/lib/utils';
import { Sticker, type StickerName } from './sticker';

const ink = '#351d2d';
/** Face, edge and the light that runs over it. */
const metals = {
    BRONZE: { face: '#e2a06b', edge: '#b9713c', light: '#f7cda6' },
    SILVER: { face: '#cfd6e4', edge: '#98a3ba', light: '#f6f8fd' },
    GOLD: { face: '#ffd24a', edge: '#e09a1b', light: '#fff0b0' },
    ROSE: { face: '#f58db4', edge: '#ba4374', light: '#ffd6e5' },
};
export type Metal = keyof typeof metals;
export type Division = Exclude<Metal, 'ROSE'>;

/** The bunny of a league division, cast in its metal. Gold wears a crown, silver a bow. */
export function DivisionMedal({
    division,
    className,
}: {
    division: Division;
    className?: string;
}) {
    const { face, edge, light } = metals[division];
    return (
        <svg
            aria-hidden
            viewBox="0 0 96 96"
            className={cn('size-12 shrink-0', className)}
            stroke={ink}
            strokeWidth="4.5"
            strokeLinejoin="round"
            strokeLinecap="round"
        >
            <path
                d="M27 46V17a8.5 8.5 0 0 1 17 0v24M52 41V17a8.5 8.5 0 0 1 17 0v29"
                fill={face}
            />
            <path
                d="M35.5 34V19M60.5 34V19"
                stroke={edge}
                strokeWidth="6"
                fill="none"
            />
            <path
                d="M14 62c0-18 13-26 34-26s34 8 34 26-13 27-34 27-34-9-34-27z"
                fill={face}
            />
            <path
                d="M23 57c2-8 8-12 16-13"
                stroke={light}
                strokeWidth="6"
                fill="none"
            />
            <path
                d="M20 74c5 8 15 12 28 12s23-4 28-12"
                stroke={edge}
                strokeWidth="5"
                fill="none"
            />
            <path
                d="M14 62c0-18 13-26 34-26s34 8 34 26-13 27-34 27-34-9-34-27z"
                fill="none"
            />
            <g fill={ink} stroke="none">
                <ellipse cx="37" cy="61" rx="4" ry="5.5" />
                <ellipse cx="59" cy="61" rx="4" ry="5.5" />
            </g>
            <path
                d="M43 71q2.5 3.5 5 0 2.5 3.5 5 0"
                fill="none"
                strokeWidth="3.5"
            />
            {division === 'GOLD' && (
                <path
                    d="m33 43-3-13 10 5 8-10 8 10 10-5-3 13z"
                    fill="#ba4374"
                    strokeWidth="4"
                />
            )}
            {division === 'SILVER' && (
                <g fill="#6f9cf0" strokeWidth="4">
                    <path d="M66 41 53 34v14zM66 41l13-7v14z" />
                    <circle cx="66" cy="41" r="3.5" />
                </g>
            )}
        </svg>
    );
}

/** Rounded waves around a circle, like the edge of a bottle cap. */
const cap = (() => {
    const waves = 12;
    const at = (turn: number, r: number) =>
        [
            50 + r * Math.cos(turn * 2 * Math.PI),
            50 + r * Math.sin(turn * 2 * Math.PI),
        ]
            .map((v) => v.toFixed(2))
            .join(' ');
    let path = `M${at(0, 42)}`;
    for (let i = 0; i < waves; i++)
        path += `Q${at((i + 0.5) / waves, 52)} ${at((i + 1) / waves, 42)}`;
    return `${path}Z`;
})();

/** A pin to collect. One that is not earned yet fills up with its metal. */
export function Pin({
    metal,
    picture,
    target,
    share,
    className,
}: {
    metal: Metal;
    picture: StickerName;
    /** What it is given for, written on its ribbon. */
    target: string;
    /** From 0 to 1, where 1 is earned. */
    share: number;
    className?: string;
}) {
    const id = useId();
    const { face, edge, light } = metals[metal];
    const earned = share >= 1;
    return (
        <span
            aria-hidden
            className={cn('relative block size-24 shrink-0', className)}
        >
            <svg viewBox="0 0 100 100" className="size-full overflow-visible">
                <clipPath id={id}>
                    <rect y={100 - share * 100} width="100" height="100" />
                </clipPath>
                <path d={cap} fill="var(--muted)" />
                <g clipPath={`url(#${id})`}>
                    <path d={cap} fill={edge} />
                    <circle cx="50" cy="50" r="35" fill={face} />
                    <path
                        d="M24 45a27 27 0 0 1 21-22"
                        stroke={light}
                        strokeWidth="6"
                        strokeLinecap="round"
                        fill="none"
                    />
                </g>
                <path
                    d={cap}
                    fill="none"
                    stroke={earned ? ink : 'var(--input)'}
                    strokeWidth="4"
                    strokeLinejoin="round"
                />
            </svg>
            <Sticker
                name={picture}
                className={cn(
                    'absolute inset-x-0 top-[20%] mx-auto size-[46%]',
                    !earned && 'opacity-45 grayscale',
                )}
            />
            <span
                className={cn(
                    'font-heading absolute inset-x-0 bottom-0 mx-auto w-fit rounded-full border-2 px-[0.6em] text-[0.8em] leading-[1.5] font-extrabold tabular-nums',
                    earned
                        ? 'border-[#351d2d] bg-[#fffaf7] text-[#351d2d]'
                        : 'border-input bg-card text-muted-foreground',
                )}
            >
                {target}
            </span>
        </span>
    );
}
