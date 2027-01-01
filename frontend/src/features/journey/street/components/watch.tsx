/** What tells you how you stand with Nam: his eyes, the key you hold, and the time you have. */
import { Eye, EyeClosed } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ItemId } from '../play-2/data/mission';
import type { StreetState } from '../engine/state';
import { MOST_DOUBT, type Phase } from '../play-2/logic/shop';
import { Key } from './word-bar';

/** Runs before every picture. */
function useFrames(work: () => void) {
    const run = useEffectEvent(work);
    useEffect(() => {
        let frame = 0;
        const next = () => {
            run();
            frame = requestAnimationFrame(next);
        };
        next();
        return () => cancelAnimationFrame(frame);
    }, []);
}

/** Next to Nam's head: one open eye for every time he has caught you. */
export function Eyes({ street }: { street: StreetState }) {
    const t = useTranslations('journey.street');
    const { run } = street;
    const [now, setNow] = useState<{ level: number; phase: Phase }>({
        level: run.doubt,
        phase: run.watch.phase,
    });
    useFrames(() => {
        const [level, phase] = [run.doubt, run.watch.phase];
        if (level !== now.level || phase !== now.phase)
            setNow({ level, phase });
    });
    return (
        <div className="grid justify-items-center gap-1">
            {now.phase === 'notice' && !run.asking && (
                <span
                    aria-hidden
                    className="journey-pop text-5xl leading-none font-extrabold text-[#fbd452] [-webkit-text-stroke:6px_#351d2d] [paint-order:stroke]"
                >
                    ?
                </span>
            )}
            <span
                role="img"
                aria-label={t('doubt', { n: now.level })}
                className="flex gap-0.5 rounded-full border-2 border-[#351d2d] bg-[#fff4e6] px-1.5 py-0.5"
            >
                {Array.from({ length: MOST_DOUBT }, (_, i) =>
                    i < now.level ? (
                        <Eye
                            key={i}
                            className="journey-pop size-5 fill-[#ff8fb4] stroke-[2.5]"
                        />
                    ) : (
                        <EyeClosed
                            key={i}
                            className="size-5 stroke-[2.5] opacity-60"
                        />
                    ),
                )}
            </span>
        </div>
    );
}

const ROUND = 2 * Math.PI * 21;
/** E with a ring that fills while you hold it. The ring is grey while Nam would see you. */
export function HoldKey({
    street,
    id,
    children,
}: {
    street: StreetState;
    id: ItemId;
    children?: React.ReactNode;
}) {
    const { run } = street;
    const ring = useRef<SVGCircleElement>(null);
    const back = useRef<HTMLSpanElement>(null);
    useFrames(() => {
        if (!ring.current || !back.current) return;
        ring.current.style.strokeDashoffset = String(
            ROUND * (1 - run.part(id)),
        );
        ring.current.style.stroke = run.strain > 0.55 ? '#e0312f' : '#ba4374';
        back.current.style.background = run.watched() ? '#b9a9bd' : '#fbd452';
        const shake = street.calm ? 0 : run.strain ** 3 * 4;
        back.current.style.translate = `${Math.sin(run.clock * 60) * shake}px`;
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

/** The time for a question, as a line around the bar that gets shorter. */
export function Limit({ street }: { street: StreetState }) {
    const line = useRef<SVGRectElement>(null);
    useFrames(() => {
        const { limit } = street.run;
        const own = line.current;
        if (!own) return;
        own.style.visibility = limit ? 'visible' : 'hidden';
        if (!limit) return;
        const part = limit.left / limit.total;
        own.style.strokeDashoffset = String(1 - part);
        own.style.stroke = part < 0.3 ? '#e0312f' : '#fbd452';
    });
    return (
        <svg
            aria-hidden
            className="pointer-events-none absolute -inset-2 size-[calc(100%+1rem)] overflow-visible"
        >
            <rect
                ref={line}
                width="100%"
                height="100%"
                rx={14}
                fill="none"
                strokeWidth={7}
                pathLength={1}
                strokeDasharray={1}
                className="invisible"
            />
        </svg>
    );
}
