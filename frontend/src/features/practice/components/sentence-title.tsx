import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { goodScore } from '../utils/speech';

/** The top of the card of a sentence. */
export function SentenceTitle({
    index,
    count,
    children,
}: {
    index: number;
    count: number;
    children?: ReactNode;
}) {
    const t = useTranslations('practice.dictation');
    return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 id="sentence" className="text-2xl">
                {t('sentence', { number: index + 1 })}
            </h2>
            <p className="text-muted-foreground text-sm font-semibold">
                {t('words', { count })}
            </p>
            {children}
        </div>
    );
}

export const scoreLook = (score: number) =>
    score >= goodScore
        ? 'bg-success-soft text-success'
        : 'bg-warning-soft text-warning';
