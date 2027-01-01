import { useEffect, useEffectEvent, useState } from 'react';
import { useLocale } from 'next-intl';
import { button, plate } from '@/features/town/components/plate';
import { ORDER, type Step } from '../data/talk';
import { useMeanings } from '../../hooks/use-meanings';

/** The order, or two ways to write a report. You choose with a number or a click, and can still walk. */
export function Order({
    step,
    found,
    covered,
    onPick,
}: {
    step: Step;
    /** Lines that are found already. */
    found: readonly string[];
    covered: boolean;
    onPick: (piece: string) => void;
}) {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    const meanings = useMeanings();
    const [wrong, setWrong] = useState<string>();
    function pick(piece?: string) {
        if (!piece || found.includes(piece)) return;
        setWrong(piece);
        onPick(piece);
    }
    const press = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.repeat || covered) return;
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
        if (digit) pick(step.pieces[Number(digit[1]) - 1]);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => press(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
    if (covered) return null;
    const report = step.id === 'report';
    return (
        <section
            aria-label={step.item[locale]}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-4 z-20 grid w-[min(28rem,calc(50%-3.5rem))] gap-1.5 bg-[#fff4e6] p-3 text-[#351d2d]`}
        >
            <h2 className="flex items-baseline justify-between gap-4 text-xl leading-tight">
                {report ? step.item[locale] : step.item.en}
                {!report && (
                    <span className="text-sm text-[#ba4374]">
                        {ORDER.title}
                    </span>
                )}
            </h2>
            {!report && meanings && (
                <p lang="vi" className="font-medium">
                    {step.item.vi}
                </p>
            )}
            {step.pieces.map((piece, i) => (
                <button
                    key={piece}
                    type="button"
                    // The keys of the game must keep working after a click.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => pick(piece)}
                    className={`${button} flex items-baseline gap-2.5 pt-1 pb-1 text-left text-[17px] leading-tight ${found.includes(piece) ? 'bg-[#bfe5df]' : piece === wrong ? 'bg-[#e6d3df]' : 'bg-white'}`}
                >
                    <span className="text-[13px] opacity-60">{i + 1}</span>
                    {piece}
                </button>
            ))}
        </section>
    );
}
