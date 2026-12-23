'use client';

import type { CSSProperties, ReactNode } from 'react';
import { Hill } from '@/features/town/components/hill';
import { useScrollStep } from '../hooks/use-scroll-step';
import { Still } from './still';

/**
 * The hill, pinned while the page scrolls past it. `stops` are the words for the street, B1, B2 and C1.
 * Where pinning does not suit the visitor, landing.css lays the same stops out as an ordinary page.
 */
export function Climb({ label, stops }: { label: string; stops: ReactNode[] }) {
    const { section, progress, step } = useScrollStep(stops.length);
    return (
        <section ref={section} aria-label={label} className="climb">
            <div className="climb-stage">
                {stops.map((words, i) => (
                    <div
                        key={i}
                        className="climb-stop"
                        data-state={
                            i === step ? 'on' : i < step ? 'past' : 'next'
                        }
                        style={{ '--i': i } as CSSProperties}
                    >
                        <Still name={`hill-${i}`} first={i === 0} />
                        <div className="climb-words">{words}</div>
                    </div>
                ))}
                <div className="climb-live" aria-hidden="true">
                    <Hill progress={progress} />
                </div>
            </div>
            <span id="climb" className="climb-first" />
        </section>
    );
}
