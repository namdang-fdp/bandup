import { useLocale } from 'next-intl';
import { Fragment, useEffect, useEffectEvent } from 'react';
import { plate } from '@/features/town/components/plate';
import { ASKED, letter, phrases } from '../data/mission';

const PARTS = new RegExp(`(${phrases.map(({ text }) => text).join('|')})`);

/** Lan's letter. Four parts of it can be pointed at, with the mouse or a number. */
export function Letter({
    covered,
    onPoint,
}: {
    covered: boolean;
    onPoint: (phrase: number) => void;
}) {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const press = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.repeat || covered) return;
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
        const at = Number(digit?.[1]) - 1;
        if (phrases[at]) onPoint(at);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
    if (covered) return null;
    return (
        <section
            aria-label={ASKED[locale]}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(46rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fffaf0] px-6 pt-4 pb-5 text-lg leading-relaxed text-[#351d2d]`}
        >
            {letter.map(({ en }) => (
                <p key={en} className="mb-1.5 font-medium last:mb-0">
                    {en.split(PARTS).map((part, i) => {
                        const at = phrases.findIndex(
                            ({ text }) => text === part,
                        );
                        if (at < 0) return <Fragment key={i}>{part}</Fragment>;
                        return (
                            <button
                                key={i}
                                type="button"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => onPoint(at)}
                                className="cursor-pointer rounded-md border-2 border-[#351d2d] bg-[#fbd452] px-1.5 font-bold outline-offset-2 outline-[#ba4374] hover:bg-[#f2a3c0] focus-visible:outline-3"
                            >
                                <span className="mr-1 text-[13px] opacity-60">
                                    {at + 1}
                                </span>
                                {part}
                            </button>
                        );
                    })}
                </p>
            ))}
        </section>
    );
}
