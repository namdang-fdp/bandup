import { useRef, type ReactNode } from 'react';
import type { Target } from '../chapter';
import { useFrames } from '../hooks/use-frames';

const keyCap =
    'inline-grid h-6 min-w-6 place-items-center rounded-md border-2 border-b-4 border-[#351d2d] bg-white px-1 text-[13px] leading-none font-extrabold text-[#351d2d]';
export const Key = ({ children }: { children: ReactNode }) => (
    <kbd className={keyCap}>{children}</kbd>
);

const ROUND = 2 * Math.PI * 21;
/** E with a ring that fills while you hold it. The ring is grey while it is a bad time. */
export function HoldKey({
    hold: { part, strain, bad },
    calm,
    children,
}: {
    hold: NonNullable<Target['hold']>;
    calm: boolean;
    children?: ReactNode;
}) {
    const ring = useRef<SVGCircleElement>(null);
    const back = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        if (!ring.current || !back.current) return;
        const tense = strain?.() ?? 0;
        ring.current.style.strokeDashoffset = String(ROUND * (1 - part()));
        ring.current.style.stroke = tense > 0.55 ? '#e0312f' : '#ba4374';
        back.current.style.background = bad?.() ? '#b9a9bd' : '#fbd452';
        const shake = calm ? 0 : tense ** 3 * 4;
        back.current.style.translate = `${Math.sin(performance.now() * 0.06) * shake}px`;
    });
    return (
        <span
            ref={back}
            className="flex items-center gap-1.5 rounded-full border-2 border-[#351d2d] pr-1 text-[15px] font-bold"
        >
            <span className="relative grid size-12 place-items-center">
                <svg
                    aria-hidden
                    viewBox="0 0 48 48"
                    className="absolute inset-0 -rotate-90"
                >
                    <circle
                        cx={24}
                        cy={24}
                        r={21}
                        fill="none"
                        stroke="#fff4e6"
                        strokeWidth={5}
                    />
                    <circle
                        ref={ring}
                        cx={24}
                        cy={24}
                        r={21}
                        fill="none"
                        strokeWidth={5}
                        strokeDasharray={ROUND}
                    />
                </svg>
                <Key>E</Key>
            </span>
            {children && <span className="pr-3">{children}</span>}
        </span>
    );
}
