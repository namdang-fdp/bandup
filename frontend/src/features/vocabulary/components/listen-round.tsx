'use client';

import { Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import type { VocabCard } from '../api/decks';
import type { NewAnswer } from '../hooks/use-answer-queue';
import { useAnswerTime } from '../hooks/use-answer-time';
import { useRound } from '../hooks/use-round';
import { hush, say, useVoice } from '../hooks/use-voice';
import { audible } from '../utils/playable';
import { pickRound } from '../utils/progress';
import { differences, judgeHeard, type Part } from '../utils/text';
import { AnswerForm } from './answer-form';
import { Example } from './flip-card';
import { RoundDone } from './round-done';
import { SpeakButton } from './speak-button';
import { StudyFrame } from './study-frame';
import { StudyPage, type Study } from './study-page';

/** A slip is a mistake here, but does not make a known word a forgotten one. */
const ratings = { right: 'GOOD', near: 'HARD', wrong: 'AGAIN' } as const;
/** Chrome only knows its voices a moment after the page has loaded. */
const voiceWaitMs = 1_000;

/** Writing down a word that is read aloud. */
export function ListenRound({ id }: { id: string }) {
    // Looked up here, so that the voices are known once the deck has come.
    const voice = useVoice();
    const [waited, setWaited] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setWaited(true), voiceWaitMs);
        return () => clearTimeout(timer);
    }, []);
    return (
        <StudyPage id={id} direction="VI_EN" need="letters">
            {(study) => {
                // Only the words that can be heard here are asked.
                const cards = audible(study.cards, voice);
                // The round is picked once, so a voice that is about to come is waited for.
                if (cards.length < study.cards.length && !waited)
                    return <main aria-busy className="min-h-svh" />;
                if (!cards.length) return <NoVoice id={id} />;
                return <Listening study={{ ...study, cards }} voice={voice} />;
            }}
        </StudyPage>
    );
}

function NoVoice({ id }: { id: string }) {
    const t = useTranslations('vocabulary');
    return (
        <StatusScreen
            mood="sad"
            title={t('dictation.noVoiceTitle')}
            text={t('dictation.noVoiceText')}
        >
            <Button asChild>
                <Link href={`/decks/${id}`}>{t('back')}</Link>
            </Button>
        </StatusScreen>
    );
}

function Listening({
    study,
    voice,
}: {
    study: Study;
    voice: SpeechSynthesisVoice | undefined;
}) {
    const { deck, cards, direction, queue } = study;
    const round = useRound(cards, () => pickRound(cards, direction));
    const { card, step } = round;
    // The next word waits in the browser, so that it is heard at once.
    const next = round.upcoming?.sound;
    useEffect(() => {
        if (next) void fetch(next).catch(() => {});
    }, [next]);
    if (!card) return <RoundDone study={study} round={round} />;
    return (
        <StudyFrame study={study} progress={round}>
            <ListenQuestion
                key={`${step}.${card.id}`}
                card={card}
                cards={deck.items}
                voice={voice}
                onAnswer={(answer) => queue.add(deck.id, [answer])}
                onNext={round.next}
            />
        </StudyFrame>
    );
}

/** Nothing on the page may name the word before the answer: no label, title or hidden text. */
function ListenQuestion({
    card,
    cards,
    voice,
    onAnswer,
    onNext,
}: {
    card: VocabCard;
    cards: VocabCard[];
    voice: SpeechSynthesisVoice | undefined;
    onAnswer: (answer: NewAnswer) => void;
    onNext: (right: boolean) => void;
}) {
    const t = useTranslations('vocabulary');
    const field = useRef<HTMLInputElement>(null);
    const [typed, type] = useState('');
    const [hinted, hint] = useState(false);
    const [right, setRight] = useState<boolean>();
    const [silent, setSilent] = useState(false);
    const time = useAnswerTime();
    const answered = right !== undefined;

    const play = () =>
        void say(card.term, card.sound, voice).then((heard) =>
            setSilent(!heard),
        );
    // A browser that wants a click first stays silent, and the button still works.
    const start = useEffectEvent(play);
    useEffect(() => {
        start();
        window.addEventListener('pagehide', hush);
        return () => {
            window.removeEventListener('pagehide', hush);
            hush();
        };
    }, []);

    function answer(verdict: keyof typeof ratings, typedAnswer?: string) {
        setRight(verdict === 'right');
        onAnswer({
            itemId: card.id,
            direction: 'VI_EN',
            activity: 'TYPING',
            heard: true,
            rating: ratings[verdict],
            typedAnswer,
            durationMs: time(),
        });
    }
    function skip() {
        type('');
        answer('wrong');
    }
    const marks =
        right === false && typed ? differences(typed, card.term) : null;
    return (
        <AnswerForm
            prompt={
                <div className="grid justify-items-center gap-3 text-center">
                    <h2 className="text-xl">{t('dictation.title')}</h2>
                    <Button
                        type="button"
                        aria-label={t('dictation.again')}
                        className="size-20 md:size-24"
                        onClick={() => {
                            play();
                            if (!answered) field.current?.focus();
                        }}
                    >
                        <Volume2 className="size-9 md:size-11" />
                    </Button>
                    {silent && !answered && (
                        <p role="alert" className="text-destructive text-sm">
                            {t('dictation.failed')}
                        </p>
                    )}
                    {/* Always there, so a screen reader hears the meaning when it comes. */}
                    <div aria-live="polite" className="empty:hidden">
                        {hinted && !answered && (
                            <p
                                lang="vi"
                                className="text-lg font-semibold break-words whitespace-pre-line"
                            >
                                {card.meaningVi}
                            </p>
                        )}
                    </div>
                    {!hinted && !answered && (
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                                hint(true);
                                field.current?.focus();
                            }}
                        >
                            {t('dictation.meaning')}
                        </Button>
                    )}
                </div>
            }
            label={t('dictation.label')}
            field={field}
            typed={typed}
            onType={type}
            right={right}
            giveUp={t('dictation.skip')}
            onCheck={() => answer(judgeHeard(typed, card, cards), typed)}
            onGiveUp={skip}
            onNext={onNext}
        >
            <p className="font-semibold">
                {t(right ? 'study.right' : 'dictation.wrong')}
            </p>
            {marks && (
                <p>
                    {t.rich('dictation.typed', {
                        b: () => <Marked parts={marks.typed} />,
                        text: typed,
                    })}
                </p>
            )}
            <p>
                {t.rich('type.answer', {
                    b: () => (
                        <Marked
                            parts={
                                marks?.term ?? [{ text: card.term, same: true }]
                            }
                        />
                    ),
                    term: card.term,
                })}
                {card.ipa && ` ${card.ipa}`}
                <SpeakButton
                    text={card.term}
                    sound={card.sound}
                    className="-my-2 ml-1"
                />
            </p>
            <p lang="vi" className="whitespace-pre-line">
                {card.meaningVi}
            </p>
            <Example card={card} />
            {!right && <p className="text-sm">{t('study.comesBack')}</p>}
        </AnswerForm>
    );
}

/** A word with the letters marked that are too many or missing. Read out as one word. */
function Marked({ parts }: { parts: Part[] }) {
    return (
        <b lang="en">
            <span className="sr-only">
                {parts.map(({ text }) => text).join('')}
            </span>
            <span aria-hidden className="whitespace-pre-wrap">
                {parts.map(({ text, same }, index) =>
                    same ? (
                        text
                    ) : (
                        <mark
                            key={index}
                            className="text-destructive bg-transparent underline decoration-2 underline-offset-4"
                        >
                            {text}
                        </mark>
                    ),
                )}
            </span>
        </b>
    );
}
