'use client';

import { useTranslations } from 'next-intl';
import { Fragment, useState } from 'react';
import { cn } from '@/lib/utils';
import type { VocabCard } from '../api/decks';
import type { NewAnswer } from '../hooks/use-answer-queue';
import { useAnswerTime } from '../hooks/use-answer-time';
import { useRound } from '../hooks/use-round';
import { pickRound } from '../utils/progress';
import { judgeCloze, type Cloze } from '../utils/cloze';
import { judge } from '../utils/text';
import { AnswerForm } from './answer-form';
import { Example, wordSize } from './flip-card';
import { RoundDone } from './round-done';
import { SpeakButton } from './speak-button';
import { StudyFrame } from './study-frame';
import { StudyPage, type Study } from './study-page';

/** A slip is remembered like a word that was barely known. */
const ratings = { right: 'GOOD', near: 'HARD', wrong: 'AGAIN' } as const;

/** Typing the English word for a meaning. */
export function TypeRound({ id }: { id: string }) {
    return (
        <StudyPage id={id} direction="VI_EN">
            {(study) => <Typing study={study} />}
        </StudyPage>
    );
}

function Typing({ study }: { study: Study }) {
    const { deck, cards, direction, queue } = study;
    const round = useRound(cards, () => pickRound(cards, direction));
    const { card, step } = round;
    if (!card) return <RoundDone study={study} round={round} />;
    return (
        <StudyFrame study={study} progress={round}>
            <TypeQuestion
                key={`${step}.${card.id}`}
                card={card}
                cards={deck.items}
                onAnswer={(answer) => queue.add(deck.id, [answer])}
                onNext={round.next}
            />
        </StudyFrame>
    );
}

export function TypeQuestion({
    card,
    cards,
    cloze,
    days,
    onAnswer,
    onNext,
}: {
    card: VocabCard;
    /** What else could be typed: other words, some with the same meaning. */
    cards: Pick<VocabCard, 'term' | 'meaningVi'>[];
    /** Asks for the gap in the example instead of the word for a meaning. */
    cloze?: Cloze;
    /** When the word comes back after a slip and after a right answer, if that is known. */
    days?: { HARD: number; GOOD: number };
    onAnswer: (answer: NewAnswer) => void;
    onNext: (right: boolean) => void;
}) {
    const t = useTranslations('vocabulary');
    const due = useTranslations('wordReview.due');
    const [typed, type] = useState('');
    const [rating, rate] = useState<'AGAIN' | 'HARD' | 'GOOD'>();
    /** Another word with the same meaning was typed: not a mistake, so nothing is recorded. */
    const [other, setOther] = useState(false);
    const time = useAnswerTime();
    const right = rating && rating !== 'AGAIN';
    const near = rating === 'HARD';
    const word = cloze?.answer ?? card.term;

    function answer(rating: 'AGAIN' | 'HARD' | 'GOOD', typedAnswer?: string) {
        setOther(false);
        rate(rating);
        onAnswer({
            itemId: card.id,
            direction: 'VI_EN',
            activity: cloze ? 'CLOZE' : 'TYPING',
            rating,
            typedAnswer,
            durationMs: time(),
        });
    }
    function check() {
        const verdict = cloze
            ? judgeCloze(typed, cloze, card, cards)
            : judge(typed, card, cards);
        if (verdict === 'other') setOther(true);
        else answer(ratings[verdict], typed);
    }
    return (
        <AnswerForm
            prompt={
                cloze ? (
                    <GappedSentence card={card} cloze={cloze} />
                ) : (
                    <h2
                        lang="vi"
                        className={cn(
                            'text-center break-words whitespace-pre-line',
                            wordSize(card.meaningVi),
                        )}
                    >
                        {card.meaningVi}
                    </h2>
                )
            }
            label={t(cloze ? 'cloze.label' : 'type.label')}
            typed={typed}
            onType={(typed) => {
                type(typed);
                setOther(false);
            }}
            right={right}
            near={near}
            notice={other && t('type.other')}
            giveUp={t('type.giveUp')}
            onCheck={check}
            onGiveUp={() => answer('AGAIN')}
            onNext={onNext}
        >
            <p>
                {right &&
                    `${t(near ? (cloze ? 'cloze.near' : 'type.near') : 'study.right')}. `}
                {t.rich('type.answer', {
                    b: (text) => <b lang="en">{text}</b>,
                    term: word,
                })}
                {/* It is written for the word itself, not for another form. */}
                {word === card.term && card.ipa && ` ${card.ipa}`}
                <SpeakButton
                    text={word}
                    sound={word === card.term ? card.sound : null}
                    className="-my-2 ml-1"
                />
            </p>
            <Example card={card} />
            {(!right || days) && (
                <p className="text-sm">
                    {right
                        ? due('again', { days: days![near ? 'HARD' : 'GOOD'] })
                        : t('study.comesBack')}
                </p>
            )}
        </AnswerForm>
    );
}

function GappedSentence({ card, cloze }: { card: VocabCard; cloze: Cloze }) {
    const t = useTranslations('vocabulary.cloze');
    return (
        <div className="grid gap-3 text-center">
            <h2
                lang="en"
                className={cn(
                    'leading-relaxed break-words whitespace-pre-line',
                    card.exampleEn!.length > 120 ? 'text-lg' : 'text-2xl',
                )}
            >
                {cloze.parts.map((part, index) => (
                    <Fragment key={index}>
                        {index > 0 && (
                            <span className="border-primary inline-block w-24 border-b-3">
                                <span className="sr-only">{t('gap')}</span>
                            </span>
                        )}
                        {part}
                    </Fragment>
                ))}
            </h2>
            <p
                lang="vi"
                className="text-muted-foreground text-lg break-words whitespace-pre-line"
            >
                {card.exampleVi ?? card.meaningVi}
            </p>
        </div>
    );
}
