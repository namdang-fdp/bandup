import { CornerDownLeft, Delete } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { button, plate } from '@/features/town/components/plate';
import type { Question } from '../play-2/data/mission';

const keyCap =
    'inline-grid h-6 min-w-6 place-items-center rounded-md border-2 border-b-4 border-[#351d2d] bg-white px-1 text-[13px] leading-none font-extrabold text-[#351d2d]';
export const Key = ({ children }: { children: ReactNode }) => (
    <kbd className={keyCap}>{children}</kbd>
);

type WordBarProps = {
    question: Question;
    /** Places of the pieces that are used, in order. */
    picked: readonly number[];
    onPick: (index: number) => void;
    onBack: () => void;
    onAsk: () => void;
    /** The time you have, drawn around it. */
    children?: ReactNode;
};

/** Low, at the bottom: the street stays in sight, and you can still walk. */
export function WordBar({
    question,
    picked,
    onPick,
    onBack,
    onAsk,
    children,
}: WordBarProps) {
    const t = useTranslations('journey.street');
    const { start, pieces, why, item } = question;
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    // The keys of the game must keep working after a click.
    const keepFocus = (event: React.MouseEvent) => event.preventDefault();
    return (
        <section
            aria-label={t('yourQuestion')}
            data-written
            className={`${plate} animate-enter absolute bottom-4 left-1/2 z-20 w-[min(52rem,calc(100%-2rem))] -translate-x-1/2 bg-[#fff4e6] px-4 pt-3 pb-3.5 text-[#351d2d]`}
        >
            {children}
            <p className="mb-2 flex flex-wrap items-baseline gap-x-3 text-[15px] leading-snug">
                <span className="rounded-md bg-[#fbd452] px-1.5 py-0.5">
                    {item.en}
                </span>
                <span className="font-semibold">{why[locale]}</span>
            </p>
            <p
                aria-live="polite"
                className="mb-2.5 flex min-h-9 flex-wrap items-center gap-1.5 border-b-2 border-dashed border-[#351d2d]/40 pb-1.5 text-xl leading-tight"
            >
                {start && <span>{start}</span>}
                {picked.map((index) => (
                    <span
                        key={index}
                        className="journey-pop rounded-md bg-[#f2a3c0] px-2 py-0.5"
                    >
                        {pieces[index]}
                    </span>
                ))}
                {!picked.length && (
                    <span className="text-base font-medium opacity-60">
                        {t('picks')}
                    </span>
                )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
                {pieces.map((piece, index) => (
                    <button
                        key={piece}
                        type="button"
                        aria-label={t('piece', { n: index + 1, text: piece })}
                        aria-pressed={picked.includes(index)}
                        onMouseDown={keepFocus}
                        onClick={() => onPick(index)}
                        className={`${button} flex items-center gap-2 bg-white px-2.5 pt-1.5 pb-1.5 text-lg aria-pressed:opacity-40`}
                    >
                        <span className="text-[13px] opacity-60">
                            {index + 1}
                        </span>
                        {piece}
                    </button>
                ))}
                <button
                    type="button"
                    aria-label={t('clear')}
                    onMouseDown={keepFocus}
                    onClick={onBack}
                    disabled={!picked.length}
                    className={`${button} ml-auto bg-[#e6d3df] px-2.5 pt-1.5 pb-1.5 disabled:opacity-40`}
                >
                    <Delete className="size-5" />
                </button>
                <button
                    type="button"
                    onMouseDown={keepFocus}
                    onClick={onAsk}
                    disabled={!picked.length}
                    className={`${button} flex items-center gap-2 bg-[#ba4374] pt-1.5 pb-1.5 text-lg text-white disabled:opacity-40`}
                >
                    {t('ask')}
                    <CornerDownLeft className="size-4" />
                </button>
            </div>
        </section>
    );
}
