import type { CSSProperties, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import s from './scenes.module.css';

/** Variables of the stylesheet: --d is how long a piece waits before it moves. */
export const vars = (values: Record<`--${string}`, string | number>) =>
    values as CSSProperties;
export const after = (seconds: number) => vars({ '--d': `${seconds}s` });

/** A piece that comes in after a while. */
export function In({
    d = 0,
    className,
    children,
}: {
    d?: number;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn(s.a, className)} style={after(d)}>
            {children}
        </div>
    );
}

/** Uneven, but the same each time. */
const height = (bar: number) => 22 + ((bar * 37 + bar * bar * 13) % 78);

export function Wave({
    bars,
    className,
    quiet = [0, 0],
}: {
    bars: number;
    className: string;
    /** From and to: where hardly anything is heard. */
    quiet?: [number, number];
}) {
    return (
        <div className={cn(s.wv, className)}>
            {Array.from({ length: bars }, (_, bar) => (
                <i
                    key={bar}
                    style={{
                        ...vars({ '--n': bar }),
                        height: `${bar >= quiet[0] && bar < quiet[1] ? 8 : height(bar)}%`,
                    }}
                />
            ))}
        </div>
    );
}

/** An estimated score with what it is made of. */
export function Scores({
    total,
    parts,
    d,
}: {
    total: number;
    parts: [
        name:
            | 'task'
            | 'order'
            | 'words'
            | 'grammar'
            | 'sounds'
            | 'flow'
            | 'content',
        score: number,
    ][];
    d: number;
}) {
    const t = useTranslations('intro.scene');
    return (
        <In d={d} className={cn(s.c, s.sd)}>
            <div className={s.hu}>
                {total.toFixed(1)}
                <small>{t('score')}</small>
            </div>
            {parts.map(([name, score], row) => (
                <div key={name} className={s.br}>
                    <span>{t(`criteria.${name}`)}</span>
                    <b>{score}</b>
                    <i>
                        <u
                            style={{
                                ...after(d + 0.2 + row / 10),
                                width: `${score * 10}%`,
                            }}
                        />
                    </i>
                </div>
            ))}
        </In>
    );
}

export const colors = {
    sun: '#ffd75e',
    mint: '#9ad8c2',
    lilac: '#c9b6f2',
    pink: '#f7b3cb',
    blue: '#a9c6ff',
    orange: '#ffb884',
};

/** Someone else, or the learner. */
export function Face({ color }: { color: string }) {
    return (
        <svg
            viewBox="40 90 176 150"
            className={s.fc}
            style={{ background: color }}
        >
            <path
                d="M48 172C48 118 82 100 128 100S208 118 208 172C208 216 174 238 128 238S48 216 48 172Z"
                fill="#fffaf7"
                stroke="#351d2d"
                strokeWidth="9"
            />
            <g fill="#351d2d">
                <ellipse cx="104" cy="166" rx="9" ry="12" />
                <ellipse cx="152" cy="166" rx="9" ry="12" />
            </g>
            <path
                d="M116 196Q122 203 128 196Q134 203 140 196"
                fill="none"
                stroke="#351d2d"
                strokeWidth="6"
                strokeLinecap="round"
            />
        </svg>
    );
}

export const bold = { b: (text: ReactNode) => <b>{text}</b> };
