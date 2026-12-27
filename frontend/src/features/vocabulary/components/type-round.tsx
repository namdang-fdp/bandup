'use client';

import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Fragment, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { VocabCard } from '../api/decks';
import type { NewAnswer } from '../hooks/use-answer-queue';
import { useAnswerTime } from '../hooks/use-answer-time';
import { useKeys } from '@/lib/hooks/use-keys';
import { useRound } from '../hooks/use-round';
import { pickRound } from '../utils/progress';
import { judgeCloze, type Cloze } from '../utils/cloze';
import { judge, plain } from '../utils/text';
import { maxLength } from '../schemas/deck';
import { Example, wordSize } from './flip-card';
import { RoundDone } from './round-done';
import { SpeakButton } from './speak-button';
import { StudyFrame } from './study-frame';
import { StudyPage, type Study } from './study-page';
import { Verdict } from './verdict';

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
    const answered = rating !== undefined;
    const right = answered ? rating !== 'AGAIN' : undefined;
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
        if (answered || !plain(typed)) return;
        const verdict = cloze
            ? judgeCloze(typed, cloze, card, cards)
            : judge(typed, card, cards);
        if (verdict === 'other') setOther(true);
        else answer(ratings[verdict], typed);
    }
    useKeys((key) => {
        if (key !== 'Enter' || right === undefined) return false;
        onNext(right);
        return true;
    });
    return (
        <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                check();
            }}
        >
            <Card className="animate-in fade-in slide-in-from-right-3 gap-5 px-5 py-6 duration-200 motion-reduce:animate-none md:px-8 md:py-8">
                {cloze ? (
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
                )}
                <label className="grid gap-2">
                    <span className="text-muted-foreground text-sm font-semibold">
                        {t(cloze ? 'cloze.label' : 'type.label')}
                    </span>
                    <Input
                        autoFocus
                        lang="en"
                        value={typed}
                        readOnly={answered}
                        maxLength={maxLength.term}
                        // Help from the keyboard would give the word away.
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        enterKeyHint="done"
                        aria-invalid={right === false}
                        className={cn(
                            'h-14 text-lg',
                            right && 'border-success bg-success-soft',
                            near && 'border-warning bg-warning-soft',
                        )}
                        onChange={({ target }) => {
                            type(target.value);
                            setOther(false);
                        }}
                    />
                </label>
                <p
                    role="status"
                    className="text-warning font-semibold empty:hidden"
                >
                    {other && t('type.other')}
                </p>
                <Verdict right={right} near={near}>
                    <p>
                        {right &&
                            `${t(near ? (cloze ? 'cloze.near' : 'type.near') : 'study.right')}. `}
                        {t.rich('type.answer', {
                            b: (text) => <b lang="en">{text}</b>,
                            term: word,
                        })}
                        {/* It is written for the word itself, not for another form. */}
                        {word === card.term && card.ipa && ` ${card.ipa}`}
                        <SpeakButton text={word} className="-my-2 ml-1" />
                    </p>
                    <Example card={card} />
                    {(!right || days) && (
                        <p className="text-sm">
                            {right
                                ? due('again', {
                                      days: days![near ? 'HARD' : 'GOOD'],
                                  })
                                : t('study.comesBack')}
                        </p>
                    )}
                </Verdict>
            </Card>
            {right !== undefined ? (
                <Button
                    // Another button than the ones before, so it takes the focus.
                    key="next"
                    type="button"
                    autoFocus
                    size="lg"
                    className="justify-self-end max-sm:w-full"
                    onClick={() => onNext(right)}
                >
                    {t('study.next')}
                    <ArrowRight />
                </Button>
            ) : (
                <div className="flex flex-wrap justify-end gap-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="lg"
                        className="max-sm:flex-1"
                        onClick={() => answer('AGAIN')}
                    >
                        {t('type.giveUp')}
                    </Button>
                    <Button
                        type="submit"
                        size="lg"
                        className="max-sm:flex-1"
                        disabled={!plain(typed)}
                    >
                        {t('type.check')}
                    </Button>
                </div>
            )}
        </form>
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
