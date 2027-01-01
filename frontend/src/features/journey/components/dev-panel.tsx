'use client';

/** Only on a developer's machine: jump around the map while playing it. */
import { useState } from 'react';
import { SUSPECTS, type Suspect } from '../data/types';

export function DevPanel({
    culprit,
    onNew,
    onJump,
    onEnd,
}: {
    culprit: Suspect;
    onNew: (culprit: Suspect) => void;
    onJump: (n: number) => void;
    onEnd: () => void;
}) {
    const [open, setOpen] = useState(false);
    const button = 'rounded border border-white/40 px-2 py-1 hover:bg-white/15';
    return (
        <div
            data-dev
            className="absolute top-16 left-2 z-40 text-xs font-bold text-white"
        >
            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                className="rounded bg-black/50 px-2 py-1 opacity-60 hover:opacity-100"
            >
                dev
            </button>
            {open && (
                <div className="mt-1 grid w-56 gap-2 rounded-lg bg-black/85 p-2">
                    <p>Culprit: {culprit}. New game with:</p>
                    <div className="flex gap-1">
                        {SUSPECTS.map((s) => (
                            <button
                                key={s}
                                type="button"
                                data-dev-culprit={s}
                                onClick={() => onNew(s)}
                                className={button}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                    <p>Jump to</p>
                    <div className="grid grid-cols-7 gap-1">
                        {Array.from({ length: 14 }, (_, i) => (
                            <button
                                key={i}
                                type="button"
                                data-dev-jump={i + 1}
                                onClick={() => onJump(i + 1)}
                                className={button}
                            >
                                {i + 1}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        data-dev-end
                        onClick={onEnd}
                        className={button}
                    >
                        ending
                    </button>
                </div>
            )}
        </div>
    );
}
