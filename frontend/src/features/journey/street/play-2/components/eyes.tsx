import { Eye, EyeClosed } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFrames } from '../../hooks/use-frames';
import type { NamRun } from '../engine/run';
import { MOST_DOUBT, type Phase } from '../logic/shop';

/** Next to Nam's head: one open eye for every time he has caught you. */
export function Eyes({ run }: { run: NamRun }) {
    const t = useTranslations('journey.street');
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
