'use client';

import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import type { Direction, VocabCard } from '../api/decks';
import type { NewAnswer } from '../hooks/use-answer-queue';
import { useDirection } from '../hooks/use-direction';
import { answerOf, optionsFor, promptOf } from '../utils/choices';
import { pickRound } from '../utils/progress';
import { FocusedTitle } from './focused-title';
import { LeaveGuard } from './leave-guard';
import { StudyFrame } from './study-frame';
import { StudyPage, type Study } from './study-page';

/** Up to 20 questions on one page, marked only after submitting. */
export function DeckTest({ id }: { id: string }) {
    const direction = useDirection();
    return (
        <StudyPage id={id} direction={direction} need="options">
            {(study) => <Test study={study} />}
        </StudyPage>
    );
}

type Item = { card: VocabCard; options: VocabCard[] };
type Pick = { optionId: string; at: string };

function Test({ study }: { study: Study }) {
    const t = useTranslations('vocabulary');
    const { deck, cards, direction, queue, again } = study;
    // Kept as it was handed out, whatever happens to the deck meanwhile.
    const [items] = useState<Item[]>(() =>
        pickRound(cards, direction).flatMap((card) => {
            const options = optionsFor(card, deck.items, direction);
            return options ? [{ card, options }] : [];
        }),
    );
    const [picks, setPicks] = useState(new Map<string, Pick>());
    const [asking, ask] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const total = items.length;
    const blank = total - picks.size;
    const right = items.filter(
        ({ card }) => picks.get(card.id)?.optionId === card.id,
    ).length;

    function submit() {
        ask(false);
        setSubmitted(true);
        // A blank says nothing about the card, so it is not sent.
        const answers = items.flatMap(({ card }): NewAnswer[] => {
            const pick = picks.get(card.id);
            if (!pick) return [];
            const correct = pick.optionId === card.id;
            return [
                {
                    itemId: card.id,
                    direction,
                    activity: 'CHOICE',
                    rating: correct ? 'GOOD' : 'AGAIN',
                    confusedItemId: correct ? undefined : pick.optionId,
                    answeredAt: pick.at,
                },
            ];
        });
        queue.add(deck.id, answers);
        queue.flush();
        window.scrollTo({ top: 0 });
    }
    return (
        <StudyFrame
            study={study}
            title={t('test.title', { title: deck.title })}
            description={t('test.answered', {
                direction: t(`direction.${direction}`),
                done: picks.size,
                total,
            })}
            action={
                !submitted && (
                    <Button
                        className="shrink-0"
                        onClick={() => (blank ? ask(true) : submit())}
                    >
                        {t('test.submit')}
                    </Button>
                )
            }
        >
            {submitted && (
                <div className="grid justify-items-center gap-4 text-center">
                    <FocusedTitle>
                        {t('test.score', { right, total })}
                    </FocusedTitle>
                    <div className="flex flex-wrap justify-center gap-3">
                        <Button variant="outline" asChild>
                            <Link href={`/decks/${deck.id}`}>{t('back')}</Link>
                        </Button>
                        <Button onClick={again}>{t('test.again')}</Button>
                    </div>
                </div>
            )}
            <Card className="gap-0 px-5 py-2 md:px-8">
                {items.map((item, index) => (
                    <Question
                        key={item.card.id}
                        number={index + 1}
                        item={item}
                        direction={direction}
                        picked={picks.get(item.card.id)?.optionId}
                        marked={submitted}
                        onPick={(optionId) =>
                            setPicks(
                                new Map(picks).set(item.card.id, {
                                    optionId,
                                    at: new Date().toISOString(),
                                }),
                            )
                        }
                    />
                ))}
            </Card>
            {!submitted && (
                <Button
                    size="lg"
                    className="self-end max-sm:w-full"
                    onClick={() => (blank ? ask(true) : submit())}
                >
                    {t('test.submit')}
                </Button>
            )}
            <AlertDialog open={asking} onOpenChange={ask}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('test.blankTitle', { count: blank })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('test.blankText')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('test.keepGoing')}
                        </AlertDialogCancel>
                        <Button onClick={submit}>{t('test.submit')}</Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <LeaveGuard
                when={picks.size > 0 && !submitted}
                title={t('test.leaveTitle')}
                text={t('test.leaveText')}
                leave={t('test.leave')}
                stay={t('test.keepGoing')}
            />
        </StudyFrame>
    );
}

function Question({
    number,
    item: { card, options },
    direction,
    picked,
    marked,
    onPick,
}: {
    number: number;
    item: Item;
    direction: Direction;
    /** The card whose answer was chosen. */
    picked?: string;
    marked: boolean;
    onPick: (optionId: string) => void;
}) {
    const t = useTranslations('vocabulary');
    const label = `question-${card.id}`;
    return (
        <section className="grid gap-3 py-5 not-first:border-t">
            <h3
                id={label}
                className="text-lg font-extrabold break-words whitespace-pre-line"
            >
                {number}.{' '}
                <span lang={direction === 'EN_VI' ? 'en' : 'vi'}>
                    {promptOf(card, direction)}
                </span>
            </h3>
            <RadioGroup
                aria-labelledby={label}
                value={picked ?? ''}
                disabled={marked}
                onValueChange={onPick}
                className="sm:grid-cols-2"
            >
                {options.map((option) => {
                    const chosen = picked === option.id;
                    const isRight = marked && option.id === card.id;
                    const isWrong = marked && chosen && !isRight;
                    const Mark = isRight ? Check : X;
                    return (
                        <Label
                            key={option.id}
                            className={cn(
                                'border-input flex min-h-13 items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-base leading-snug font-bold transition-colors',
                                !marked &&
                                    'hover:border-ring hover:bg-accent cursor-pointer',
                                chosen && 'border-primary bg-accent',
                                isRight && 'border-success bg-success-soft',
                                isWrong &&
                                    'border-destructive bg-destructive-soft',
                            )}
                        >
                            <RadioGroupItem
                                value={option.id}
                                className="size-5 border-2 disabled:opacity-100"
                            />
                            <span
                                lang={direction === 'EN_VI' ? 'vi' : 'en'}
                                className="min-w-0 flex-1 break-words"
                            >
                                {answerOf(option, direction)}
                            </span>
                            {(isRight || isWrong) && (
                                <span
                                    className={cn(
                                        'flex shrink-0 items-center gap-1 text-xs',
                                        isRight
                                            ? 'text-success'
                                            : 'text-destructive',
                                    )}
                                >
                                    <Mark aria-hidden className="size-4" />
                                    {t(
                                        isRight
                                            ? 'choice.rightAnswer'
                                            : 'choice.yours',
                                    )}
                                </span>
                            )}
                        </Label>
                    );
                })}
            </RadioGroup>
            {marked && !picked && (
                <p className="text-muted-foreground text-sm font-semibold">
                    {t('test.blank')}
                </p>
            )}
        </section>
    );
}
