import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useEffectEvent } from 'react';
import { Button } from '@/components/ui/button';
import type { Round } from '../hooks/use-round';
import { isKnown, roundSize } from '../utils/progress';
import { FocusedTitle } from './focused-title';
import { StudyFrame } from './study-frame';
import type { Study } from './study-page';
import { WordList } from './word-list';

/** What a round brought, and the next one. */
export function RoundDone({
    study,
    round: { total, missed },
}: {
    study: Study;
    round: Round;
}) {
    const t = useTranslations('vocabulary');
    const { deck, cards, queue, again } = study;
    const send = useEffectEvent(queue.flush);
    useEffect(() => send(), []);
    return (
        <StudyFrame study={study}>
            <div className="flex flex-col items-center gap-3 text-center">
                <Image
                    src="/bu-celebrate.svg"
                    width={150}
                    height={150}
                    alt=""
                    className="enter"
                />
                <FocusedTitle>{t('done.title', { count: total })}</FocusedTitle>
                <p className="enter text-muted-foreground text-lg text-pretty [--i:2]">
                    {t('done.text', {
                        right: total - missed.length,
                        known: deck.items.filter(isKnown).length,
                        count: deck.items.length,
                    })}
                </p>
            </div>
            {missed.length > 0 && (
                <WordList
                    title={t('done.again', { count: missed.length })}
                    cards={missed}
                />
            )}
            <div className="enter flex flex-wrap justify-center gap-3 [--i:4]">
                <Button variant="outline" asChild>
                    <Link href={`/decks/${deck.id}`}>{t('back')}</Link>
                </Button>
                <Button onClick={again}>
                    {t('done.next', {
                        count: Math.min(cards.length, roundSize),
                    })}
                </Button>
            </div>
        </StudyFrame>
    );
}
