'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useEffectEvent, useState } from 'react';
import { OpenPage } from '@/components/open-page';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Direction } from '../api/decks';
import type { DueWord } from '../api/reviews';
import {
    useAnswerQueue,
    type AnswerQueue,
    type NewAnswer,
} from '../hooks/use-answer-queue';
import { useDue, useToday } from '../hooks/use-reviews';
import { useRound, type Round } from '../hooks/use-round';
import { directions } from '../utils/progress';
import { reviewPath } from './due-tiles';
import { FlipQuestion } from './flip-round';
import { FocusedTitle } from './focused-title';
import { StudyFrame } from './study-frame';
import { TypeQuestion } from './type-round';

/** The server has every answer, or will not get them soon. Until then it would ask them again. */
const isSettled = ({ pending, state }: AnswerQueue) =>
    !pending.length || ['offline', 'failed', 'refused'].includes(state);

/** The words due today in one direction, from every deck: turned over, or typed in English. */
export function ReviewRound({ direction }: { direction: Direction }) {
    const t = useTranslations('wordReview.round');
    const queue = useAnswerQueue();
    const [round, setRound] = useState(0);
    const due = useDue(direction, round, isSettled(queue));
    return (
        <OpenPage bare query={due} back={{ href: '/review', text: t('back') }}>
            {(words) => (
                <Words
                    key={round}
                    due={words}
                    direction={direction}
                    queue={queue}
                    again={() => setRound(round + 1)}
                />
            )}
        </OpenPage>
    );
}

function Words({
    due,
    direction,
    queue,
    again,
}: {
    due: DueWord[];
    direction: Direction;
    queue: AnswerQueue;
    again: () => void;
}) {
    const t = useTranslations('wordReview.round');
    const name = useTranslations('vocabulary.direction');
    // Kept as it was handed out: an answer changes what is due, but not this round.
    const [words] = useState(() => {
        const known = new Set(
            queue.pending
                .filter(
                    ({ answer }) =>
                        answer.direction === direction &&
                        answer.rating !== 'AGAIN',
                )
                .map(({ answer }) => answer.itemId),
        );
        return new Map(
            due
                .filter(({ card }) => !known.has(card.id))
                .map((word) => [word.card.id, word]),
        );
    });
    const cards = [...words.values()].map(({ card }) => card);
    const round = useRound(cards, () => cards);
    const { card, step, missed } = round;
    const study = {
        queue,
        title: name(direction),
        exit: { href: '/review', text: t('exit') },
    };
    if (!words.size)
        return (
            <StatusScreen
                mood="wow"
                title={t('emptyTitle')}
                text={t('emptyText')}
            >
                <Button asChild>
                    <Link href="/review">{t('back')}</Link>
                </Button>
            </StatusScreen>
        );
    if (!card)
        return (
            <StudyFrame study={study}>
                <Done
                    round={round}
                    direction={direction}
                    queue={queue}
                    again={again}
                />
            </StudyFrame>
        );

    const { deckId, hardDays, goodDays, sameMeaning } = words.get(card.id)!;
    // Worked out before the first answer, so it no longer holds after a wrong one.
    const days = missed.includes(card)
        ? undefined
        : { AGAIN: 0, HARD: hardDays, GOOD: goodDays };
    const add = (answer: NewAnswer) => queue.add(deckId, [answer]);
    const key = `${step}.${card.id}`;
    return (
        <StudyFrame study={study} progress={round}>
            {direction === 'EN_VI' ? (
                <FlipQuestion
                    key={key}
                    card={card}
                    direction={direction}
                    focused={step > 0}
                    days={days}
                    onGrade={(rating, durationMs) => {
                        add({
                            itemId: card.id,
                            direction,
                            activity: 'FLASHCARD',
                            rating,
                            durationMs,
                        });
                        round.next(rating !== 'AGAIN');
                    }}
                />
            ) : (
                <TypeQuestion
                    key={key}
                    card={card}
                    cards={[
                        ...cards,
                        ...sameMeaning.map((term) => ({
                            term,
                            meaningVi: card.meaningVi,
                        })),
                    ]}
                    days={days}
                    onAnswer={add}
                    onNext={round.next}
                />
            )}
        </StudyFrame>
    );
}

function Done({
    round: { total, missed },
    direction,
    queue,
    again,
}: {
    round: Round;
    direction: Direction;
    queue: AnswerQueue;
    again: () => void;
}) {
    const t = useTranslations('wordReview');
    const name = useTranslations('vocabulary.direction');
    const send = useEffectEvent(queue.flush);
    useEffect(() => send(), []);
    const today = useToday(!queue.pending.length);
    // Only once the answers of this round are counted.
    const counts = !queue.pending.length && !today.isFetching && today.data;
    const left = (of: Direction) =>
        (counts && counts.find((item) => item.direction === of)?.dueCount) || 0;
    const other = directions.find((item) => item !== direction)!;
    return (
        <>
            <div className="flex flex-col items-center gap-3 text-center">
                <Image
                    src="/bu-celebrate.svg"
                    width={150}
                    height={150}
                    alt=""
                    className="enter"
                />
                <FocusedTitle>{t('done.title')}</FocusedTitle>
            </div>
            <dl className="enter grid grid-cols-2 gap-3 [--i:2]">
                {[
                    { text: t('done.good'), value: total - missed.length },
                    { text: t('done.soon'), value: missed.length },
                ].map(({ text, value }) => (
                    <Card
                        key={text}
                        className="flex-col-reverse items-center gap-0 px-4 py-4"
                    >
                        <dt className="font-bold">{text}</dt>
                        <dd className="font-heading text-3xl font-extrabold tabular-nums">
                            {value}
                        </dd>
                    </Card>
                ))}
            </dl>
            {missed.length > 0 && (
                <Card className="enter gap-2 px-5 py-5 [--i:3]">
                    <h3 className="font-extrabold">
                        {t('done.missed', { count: missed.length })}
                    </h3>
                    <ul className="divide-y border-t">
                        {missed.map((card) => (
                            <li
                                key={card.id}
                                className="flex flex-wrap justify-between gap-x-6 py-2.5"
                            >
                                <span
                                    lang="en"
                                    className="max-w-full font-bold break-words"
                                >
                                    {card.term}
                                </span>
                                <span className="text-muted-foreground max-w-full break-words">
                                    {card.meaningVi}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}
            <div className="enter flex flex-wrap justify-center gap-3 [--i:4]">
                <Button variant="outline" asChild>
                    <Link href="/review">{t('round.back')}</Link>
                </Button>
                {left(other) > 0 && (
                    <Button variant="secondary" asChild>
                        <Link href={reviewPath[other]}>
                            {t('done.other', {
                                direction: name(other),
                                count: left(other),
                            })}
                        </Link>
                    </Button>
                )}
                {left(direction) > 0 && (
                    <Button onClick={again}>
                        {t('done.next', { count: left(direction) })}
                    </Button>
                )}
            </div>
        </>
    );
}
