'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { NAMES } from '../data/cast';
import type { Line } from '../data/types';
import { InkButton, Meaning, paper, Replay, useGame, useSpeak } from './game';
import { cn } from '@/lib/utils';

const TAG: Partial<Record<Line['who'], string>> = {
    bu: '#e8468a',
    nam: '#178f86',
    hoa: '#c2306f',
    tu: '#4668b8',
    fox: '#8a2f55',
    tom: '#c9761d',
    caller: '#2c2140',
    shop: '#6c4aa0',
    app: '#5a6b8c',
};

/** Letters appear one by one; a tap shows the rest. */
function useTyped(text: string, instant: boolean) {
    const [count, setCount] = useState(0);
    useEffect(() => {
        if (instant) return;
        const timer = setInterval(() => setCount((c) => c + 2), 30);
        return () => clearInterval(timer);
    }, [instant]);
    const shown = instant ? text.length : Math.min(count, text.length);
    return {
        shown,
        done: shown >= text.length,
        finish: () => setCount(text.length),
    };
}

function Bubble({ line, onNext }: { line: Line; onNext: () => void }) {
    const t = useTranslations('journey');
    const { calm } = useGame();
    const speak = useSpeak();
    const { shown, done, finish } = useTyped(line.en, calm);
    const next = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        void speak(line);
        next.current?.focus({ preventScroll: true });
        // The sentence is said once, when its bubble appears.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div
            className={cn(paper, 'animate-enter relative p-4 pt-6')}
            onClick={() => (done ? onNext() : finish())}
        >
            {line.who !== 'narrator' && (
                <span
                    className="font-heading absolute -top-4 left-4 rounded-full border-[2.5px] border-[#3b1d4f] px-3 py-0.5 text-base font-bold text-white"
                    style={{ background: TAG[line.who] }}
                >
                    {NAMES[line.who]}
                </span>
            )}
            <div className="flex items-start gap-1">
                <Meaning
                    text={line}
                    className={cn(
                        'min-h-14 flex-1 text-lg leading-snug font-bold sm:text-xl',
                        line.who === 'narrator' && 'italic',
                    )}
                >
                    <span aria-hidden>
                        {line.en.slice(0, shown)}
                        <span className="opacity-0">
                            {line.en.slice(shown)}
                        </span>
                    </span>
                    <span className="sr-only">{line.en}</span>
                </Meaning>
                <Replay line={line} label={t('replay')} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#8a6a9a]">
                    {t('tapMeaning')}
                </p>
                <InkButton
                    ref={next}
                    tone="pink"
                    data-play="next"
                    className="flex shrink-0 items-center gap-1"
                    onClick={(event) => {
                        event.stopPropagation();
                        if (done) onNext();
                        else finish();
                    }}
                >
                    {t('next')}
                    <ChevronRight className="size-4" />
                </InkButton>
            </div>
        </div>
    );
}

/** Lines one after another. `onLine` tells the stage who is speaking. */
export function Dialogue({
    lines,
    onDone,
    onLine,
}: {
    lines: Line[];
    onDone: () => void;
    onLine?: (line: Line) => void;
}) {
    const [at, setAt] = useState(0);
    const { sound } = useGame();
    const line = lines[at];
    useEffect(() => {
        if (line) onLine?.(line);
        // Only when the line changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [line]);
    if (!line) return null;
    return (
        <Bubble
            key={at}
            line={line}
            onNext={() => {
                sound.hush();
                globalThis.speechSynthesis?.cancel();
                if (at + 1 < lines.length) setAt(at + 1);
                else onDone();
            }}
        />
    );
}
