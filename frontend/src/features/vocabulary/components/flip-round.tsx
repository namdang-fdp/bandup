'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Direction, VocabCard } from '../api/decks';
import { useAnswerTime } from '../hooks/use-answer-time';
import { useDirection } from '../hooks/use-direction';
import { useKeys } from '@/lib/hooks/use-keys';
import { useRound } from '../hooks/use-round';
import { pickRound } from '../utils/progress';
import { FlipCard } from './flip-card';
import { RoundDone } from './round-done';
import { StudyFrame } from './study-frame';
import { StudyPage, type Study } from './study-page';

/** Turning cards over and saying how well each was remembered. */
export function FlipRound({ id }: { id: string }) {
    const direction = useDirection();
    return (
        <StudyPage id={id} direction={direction}>
            {(study) => <Flip study={study} />}
        </StudyPage>
    );
}

const grades = [
    {
        rating: 'AGAIN',
        className:
            'bg-destructive-soft text-destructive hover:bg-destructive-soft/70',
    },
    {
        rating: 'HARD',
        className: 'bg-warning-soft text-warning hover:bg-warning-soft/70',
    },
    {
        rating: 'GOOD',
        className: 'bg-success-soft text-success hover:bg-success-soft/70',
    },
] as const;
type Rating = (typeof grades)[number]['rating'];

/** A round over `study.cards`. */
export function Flip({ study }: { study: Study }) {
    const { deck, cards, direction, queue } = study;
    const round = useRound(cards, () => pickRound(cards, direction));
    const { card, step } = round;
    if (!card) return <RoundDone study={study} round={round} />;
    return (
        <StudyFrame study={study} progress={round}>
            <FlipQuestion
                key={`${step}.${card.id}`}
                card={card}
                direction={direction}
                focused={step > 0}
                onGrade={(rating, durationMs) => {
                    queue.add(deck.id, [
                        {
                            itemId: card.id,
                            direction,
                            activity: 'FLASHCARD',
                            rating,
                            durationMs,
                        },
                    ]);
                    round.next(rating !== 'AGAIN');
                }}
            />
        </StudyFrame>
    );
}

export function FlipQuestion({
    card,
    direction,
    focused,
    days,
    onGrade,
}: {
    card: VocabCard;
    direction: Direction;
    focused: boolean;
    /** When the word comes back after each grade, if that is known. */
    days?: Record<Rating, number>;
    onGrade: (rating: Rating, durationMs?: number) => void;
}) {
    const t = useTranslations('vocabulary.flip');
    const due = useTranslations('wordReview.due');
    const [flipped, flip] = useState(false);
    // Turning it back must not take the grades away.
    const [seen, see] = useState(false);
    const time = useAnswerTime();
    const turn = () => {
        flip(!flipped);
        see(true);
    };
    useKeys((key) => {
        const grade = grades[Number(key) - 1];
        if (key === ' ') turn();
        else if (seen && grade) onGrade(grade.rating, time());
        else return false;
        return true;
    });
    return (
        <>
            <FlipCard
                card={card}
                direction={direction}
                flipped={flipped}
                onFlip={turn}
                focused={focused}
                className="animate-in fade-in slide-in-from-right-3 min-h-72 duration-200 motion-reduce:animate-none"
            />
            {seen && (
                <div className="animate-in fade-in grid gap-3 text-center duration-200 motion-reduce:animate-none">
                    <p id="grade" className="font-bold">
                        {t('question')}
                    </p>
                    <div
                        role="group"
                        aria-labelledby="grade"
                        className="grid grid-cols-3 gap-2 md:gap-3"
                    >
                        {grades.map(({ rating, className }) => (
                            <Button
                                key={rating}
                                size="lg"
                                variant="ghost"
                                className={cn(
                                    'px-2',
                                    days && 'h-auto flex-col gap-0 py-2',
                                    className,
                                )}
                                onClick={() => onGrade(rating, time())}
                            >
                                {t(rating)}
                                {days && (
                                    <span className="text-xs font-semibold">
                                        {days[rating]
                                            ? due('in', { days: days[rating] })
                                            : due('today')}
                                    </span>
                                )}
                            </Button>
                        ))}
                    </div>
                </div>
            )}
            <p className="text-muted-foreground text-center text-sm pointer-coarse:hidden">
                {t('keys')}
            </p>
        </>
    );
}
