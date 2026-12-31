'use client';

import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { VocabCard } from '../api/decks';
import type { NewAnswer } from '../hooks/use-answer-queue';
import { useAnswerTime } from '../hooks/use-answer-time';
import { useDirection } from '../hooks/use-direction';
import { useKeys } from '@/lib/hooks/use-keys';
import { useRound } from '../hooks/use-round';
import { answerOf, optionsFor, promptOf } from '../utils/choices';
import { pickRound } from '../utils/progress';
import { Example, wordSize } from './flip-card';
import { RoundDone } from './round-done';
import { SpeakButton } from './speak-button';
import { StudyFrame } from './study-frame';
import { StudyPage, type Study } from './study-page';
import { Verdict } from './verdict';

/** Picking the answer out of four, and hearing at once whether it was right. */
export function ChoiceRound({ id }: { id: string }) {
    const direction = useDirection();
    return (
        <StudyPage id={id} direction={direction} need="options">
            {(study) => <Choice study={study} />}
        </StudyPage>
    );
}

function Choice({ study }: { study: Study }) {
    const { deck, cards, direction, queue } = study;
    const round = useRound(cards, () => pickRound(cards, direction));
    const { card, step } = round;
    if (!card) return <RoundDone study={study} round={round} />;
    return (
        <StudyFrame study={study} progress={round}>
            <Question
                key={`${step}.${card.id}`}
                card={card}
                study={study}
                onAnswer={(answer) => queue.add(deck.id, [answer])}
                onNext={round.next}
            />
        </StudyFrame>
    );
}

function Question({
    card,
    study: { deck, direction },
    onAnswer,
    onNext,
}: {
    card: VocabCard;
    study: Study;
    onAnswer: (answer: NewAnswer) => void;
    onNext: (right: boolean) => void;
}) {
    const t = useTranslations('vocabulary');
    // Kept: another card may go or change while this one is on screen.
    const [options] = useState(
        () => optionsFor(card, deck.items, direction) ?? [card],
    );
    const [picked, setPicked] = useState<VocabCard | null>(null);
    const time = useAnswerTime();
    const right = picked ? picked.id === card.id : undefined;
    const prompt = promptOf(card, direction);
    const bold = (text: React.ReactNode) => <b>{text}</b>;

    function pick(option: VocabCard) {
        if (picked) return;
        setPicked(option);
        const correct = option.id === card.id;
        onAnswer({
            itemId: card.id,
            direction,
            activity: 'CHOICE',
            rating: correct ? 'GOOD' : 'AGAIN',
            confusedItemId: correct ? undefined : option.id,
            durationMs: time(),
        });
    }
    useKeys((key) => {
        const option = options[Number(key) - 1];
        if (picked && key === 'Enter') onNext(right!);
        else if (!picked && option) pick(option);
        else return false;
        return true;
    });
    return (
        <>
            <Card className="animate-in fade-in slide-in-from-right-3 gap-5 px-5 py-6 duration-200 motion-reduce:animate-none md:px-8 md:py-8">
                <div className="grid gap-2">
                    <p className="text-muted-foreground text-sm font-semibold">
                        {t(`choice.${direction}`)}
                    </p>
                    <h2
                        lang={direction === 'EN_VI' ? 'en' : 'vi'}
                        className={cn(
                            'break-words whitespace-pre-line',
                            wordSize(prompt),
                        )}
                    >
                        {prompt}
                    </h2>
                    {(direction === 'EN_VI' || picked) && (
                        <div className="text-muted-foreground flex items-center gap-1">
                            <SpeakButton
                                text={card.term}
                                sound={card.sound}
                                className="-ml-2"
                            />
                            {card.ipa}
                        </div>
                    )}
                </div>
                <ol className="grid gap-3 sm:grid-cols-2">
                    {options.map((option, index) => {
                        const isRight = !!picked && option.id === card.id;
                        const isWrong = option === picked && !isRight;
                        return (
                            <li key={option.id} className="grid">
                                <button
                                    type="button"
                                    // Not `disabled`, which would throw the focus away.
                                    aria-disabled={!!picked}
                                    onClick={() => pick(option)}
                                    className={cn(
                                        'border-input focus-visible:ring-ring/50 flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left font-bold transition-colors outline-none focus-visible:ring-[3px]',
                                        !picked &&
                                            'hover:border-ring hover:bg-accent',
                                        isRight &&
                                            'border-success bg-success-soft',
                                        isWrong &&
                                            'border-destructive bg-destructive-soft',
                                    )}
                                >
                                    <span
                                        aria-hidden
                                        className={cn(
                                            'grid size-7 shrink-0 place-items-center rounded-full border-2 text-sm font-extrabold',
                                            isRight &&
                                                'bg-success border-success text-white',
                                            isWrong &&
                                                'border-destructive text-destructive',
                                        )}
                                    >
                                        {index + 1}
                                    </span>
                                    <span
                                        lang={
                                            direction === 'EN_VI' ? 'vi' : 'en'
                                        }
                                        className="min-w-0 flex-1 break-words"
                                    >
                                        {answerOf(option, direction)}
                                    </span>
                                    {(isRight || isWrong) && (
                                        <span className="shrink-0 text-xs font-bold">
                                            {t(
                                                isRight
                                                    ? 'choice.rightAnswer'
                                                    : 'choice.yours',
                                            )}
                                        </span>
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ol>
                <Verdict right={right}>
                    <p>
                        {right && `${t('study.right')}. `}
                        {t.rich('choice.answer', {
                            b: bold,
                            prompt,
                            answer: answerOf(card, direction),
                        })}{' '}
                        {!right && t('study.comesBack')}
                    </p>
                    <Example card={card} />
                </Verdict>
            </Card>
            {picked ? (
                <Button
                    autoFocus
                    size="lg"
                    className="self-end max-sm:w-full"
                    onClick={() => onNext(right!)}
                >
                    {t('study.next')}
                    <ArrowRight />
                </Button>
            ) : (
                <p className="text-muted-foreground text-center text-sm pointer-coarse:hidden">
                    {t('choice.keys')}
                </p>
            )}
        </>
    );
}
