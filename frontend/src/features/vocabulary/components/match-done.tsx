import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useEffectEvent } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { saveMatchRecord, type VocabCard } from '../api/decks';
import { deckKey, useDeckAction } from '../hooks/use-decks';
import { FocusedTitle } from './focused-title';
import { WordList } from './word-list';

/** The time of one game, and the words that were paired wrongly. */
export function MatchDone({
    deckId,
    ms,
    missed,
    best,
    onStudy,
    onAgain,
}: {
    deckId: string;
    ms?: number;
    missed: VocabCard[];
    /** Before this game. */
    best: number | null;
    onStudy: () => void;
    onAgain: () => void;
}) {
    const t = useTranslations('vocabulary');
    const message = useErrorMessage();
    const save = useDeckAction(
        (ms: number) => saveMatchRecord(deckId, ms),
        deckKey(deckId),
    );
    const isRecord = ms !== undefined && (best === null || ms < best);
    const keep = useEffectEvent(() => isRecord && save.mutate(ms));
    useEffect(() => void keep(), []);
    return (
        <>
            <div className="flex flex-col items-center gap-3 text-center">
                <Image
                    src="/bu-celebrate.svg"
                    width={200}
                    height={200}
                    alt=""
                    className="enter"
                />
                <FocusedTitle>
                    {ms === undefined
                        ? t('match.doneUntimed')
                        : t('match.doneTitle', { seconds: ms / 1000 })}
                </FocusedTitle>
                <p className="enter text-muted-foreground text-lg text-pretty [--i:2]">
                    {ms === undefined
                        ? t('match.away')
                        : isRecord
                          ? t('match.record')
                          : t('match.notRecord', { seconds: best! / 1000 })}
                </p>
                {save.error && (
                    <div className="grid justify-items-center gap-2">
                        <FormError>
                            {t('match.notSaved', {
                                reason: message(save.error),
                            })}
                        </FormError>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => save.mutate(ms!)}
                        >
                            {t('study.retry')}
                        </Button>
                    </div>
                )}
            </div>
            {missed.length > 0 && (
                <WordList
                    title={t('match.missed', { count: missed.length })}
                    cards={missed}
                />
            )}
            <div className="enter flex flex-wrap justify-center gap-3 [--i:4]">
                <Button variant="outline" asChild>
                    <Link href={`/decks/${deckId}`}>{t('back')}</Link>
                </Button>
                {missed.length > 0 && (
                    <Button variant="secondary" onClick={onStudy}>
                        {t('match.study')}
                    </Button>
                )}
                <Button onClick={onAgain}>{t('match.again')}</Button>
            </div>
        </>
    );
}
