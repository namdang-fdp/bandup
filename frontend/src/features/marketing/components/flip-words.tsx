'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

const EVERY = 2800;

/**
 * The end of the headline, changing in place: the old word flies off, the new one lands letter by letter.
 * After ui.aceternity.com/components/flip-words, in CSS so the page needs no animation library.
 */
export function FlipWords({
    words,
}: {
    words: { text: string; level?: string }[];
}) {
    const box = useRef<HTMLSpanElement>(null);
    const [turn, setTurn] = useState(0);

    useEffect(() => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const id = setInterval(() => {
            const here = box.current!;
            // Rests while scrolled away, or faded out by the next stop of the climb.
            const seen =
                !document.hidden &&
                here.getBoundingClientRect().bottom > 0 &&
                here.checkVisibility?.({ opacityProperty: true }) !== false;
            if (seen) setTurn((n) => n + 1);
        }, EVERY);
        return () => clearInterval(id);
    }, []);

    const [now, old] = [turn, turn - 1].map((n) =>
        n < 0 ? null : words[n % words.length],
    );
    return (
        <span ref={box} className="flip">
            {old && (
                <span
                    key={turn - 1}
                    className="flip-out"
                    data-level={old.level}
                >
                    {old.text}
                </span>
            )}
            <span key={turn} className="flip-in" data-level={now!.level}>
                {turn === 0
                    ? now!.text
                    : [...now!.text].map((letter, i) => (
                          <span key={i} style={{ '--l': i } as CSSProperties}>
                              {letter === ' ' ? '\u00a0' : letter}
                          </span>
                      ))}
            </span>
        </span>
    );
}
