'use client';

import {
    ArrowRight,
    ChevronDown,
    LoaderCircle,
    Quote,
    Square,
    TrendingUp,
    Volume2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { Note } from '@/components/note';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { Answer, Session, Tries } from '../api/speaking';
import { useGradeAgain } from '../hooks/use-sessions';
import { useBetterVoice, useTries } from '../hooks/use-tries';
import { segmentsOf, tokensOf } from '../utils/transcript';
import { AnswerTry } from './answer-try';
import { Clip, usePlayer } from './result-player';
import { Spoken } from './spoken';

type Feedback = NonNullable<Answer['feedback']>;

/** Every question with what the learner said, why it is worth what it is, and how to say it better. */
export function AnswerCards({ session }: { session: Session }) {
    const text = useExamText();
    const tries = useTries(session.id);
    /** The question that is being said again. One microphone, one question. */
    const [speaking, setSpeaking] = useState<number | null>(null);
    const { answers, grading } = session;
    const codes = [...new Set(answers.map(({ partCode }) => partCode))];
    const first = grading?.weakestTurn ?? answers[0]?.turn;
    return (
        <>
            <Missing session={session} />
            {codes.map((code) => (
                // Grids lay out wrongly over the end of a printed page.
                <section
                    key={code}
                    className="grid gap-3 print:block print:space-y-3"
                >
                    <h3
                        className={cn(
                            'font-heading break-after-avoid px-2 text-xl font-extrabold',
                            codes.length === 1 && 'sr-only',
                        )}
                    >
                        {text.part(code, false)}
                    </h3>
                    <ol className="grid gap-3 print:block print:space-y-3">
                        {answers
                            .filter(({ partCode }) => partCode === code)
                            .map((answer) => (
                                <li key={answer.turn}>
                                    <AnswerCard
                                        sessionId={session.id}
                                        answer={answer}
                                        first={answer.turn === first}
                                        weakest={
                                            answer.turn === grading?.weakestTurn
                                        }
                                        readAloud={!!grading?.readAloud}
                                        tries={tries.data}
                                        speaking={speaking}
                                        onSpeaking={setSpeaking}
                                    />
                                </li>
                            ))}
                    </ol>
                </section>
            ))}
        </>
    );
}

/** The score is there, and some of the feedback is not. */
function Missing({ session }: { session: Session }) {
    const t = useTranslations('speaking.result.answers');
    const message = useErrorMessage();
    const again = useGradeAgain(session.id);
    const state = session.grading?.answers;
    if (state === 'QUEUED')
        return (
            <p
                role="status"
                className="text-muted-foreground flex items-center gap-2.5 px-2 font-bold print:hidden"
            >
                <LoaderCircle
                    aria-hidden
                    className="text-skill-speaking size-5 animate-spin motion-reduce:animate-none"
                />
                {t('working')}
            </p>
        );
    if (state !== 'FAILED') return null;
    return (
        <div className="grid justify-items-start gap-3 print:hidden">
            <Note tone="warning" title={t('missing')}>
                <MorphButton
                    size="sm"
                    className="mt-2"
                    phase={again.isPending ? 'busy' : 'idle'}
                    busyLabel={t('sending')}
                    onClick={() => again.mutate()}
                >
                    {t('ask')}
                </MorphButton>
            </Note>
            <FormError>{again.error && message(again.error)}</FormError>
        </div>
    );
}

function AnswerCard({
    sessionId,
    answer,
    first,
    weakest,
    readAloud,
    tries,
    speaking,
    onSpeaking,
}: {
    sessionId: string;
    answer: Answer;
    first: boolean;
    weakest: boolean;
    readAloud: boolean;
    tries: Tries | undefined;
    speaking: number | null;
    onSpeaking: (turn: number | null) => void;
}) {
    const t = useTranslations('speaking.result');
    const body = useId();
    // Until somebody touches it, it follows which answer is the weakest.
    const [touched, setTouched] = useState<boolean>();
    // The microphone must not be on in a card that nobody sees.
    const open = (touched ?? first) || speaking === answer.turn;
    const { question, phrases, recordingUrl, seconds, feedback } = answer;
    const silent = phrases?.length === 0;
    let line = feedback?.next[0];
    if (silent) line = t('silence');
    if (phrases === null) line = t('unheard');
    return (
        <Card className="gap-0 overflow-hidden py-0 print:block print:overflow-visible print:shadow-none">
            <h4 className="font-sans">
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={body}
                    onClick={() => setTouched(!open)}
                    className="hover:bg-accent focus-visible:ring-ring/50 flex w-full items-start gap-3 px-5 py-4 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-inset sm:px-6"
                >
                    <span className="grid min-w-0 flex-1 justify-items-start gap-1">
                        {weakest && (
                            <span className="bg-warning-soft text-warning rounded-full px-2.5 text-sm leading-6 font-extrabold">
                                {t('answers.first')}
                            </span>
                        )}
                        <span lang="en" className="text-lg font-extrabold">
                            {question}
                        </span>
                        {!open && line && (
                            <span className="text-muted-foreground line-clamp-1 font-medium print:hidden">
                                {line}
                            </span>
                        )}
                    </span>
                    <ChevronDown
                        aria-hidden
                        className={cn(
                            'text-muted-foreground mt-1 size-5 shrink-0 transition-transform duration-200 motion-reduce:transition-none print:hidden',
                            open && 'rotate-180',
                        )}
                    />
                </button>
            </h4>
            <div
                id={body}
                className={cn(
                    'grid gap-6 px-5 pt-1 pb-6 sm:px-6 print:block print:space-y-6',
                    !open && 'hidden',
                )}
            >
                <div className="grid gap-3">
                    <Words answer={answer} />
                    {recordingUrl && (
                        <Clip
                            url={recordingUrl}
                            seconds={seconds}
                            label={question}
                        />
                    )}
                </div>
                {feedback && (
                    <Advice
                        sessionId={sessionId}
                        turn={answer.turn}
                        feedback={feedback}
                        silent={silent}
                        readAloud={readAloud}
                    />
                )}
                {tries && (
                    <AnswerTry
                        sessionId={sessionId}
                        answer={answer}
                        tries={tries}
                        blocked={speaking !== null && speaking !== answer.turn}
                        onSpeaking={(on) => onSpeaking(on ? answer.turn : null)}
                    />
                )}
            </div>
        </Card>
    );
}

/** What was said. A marked piece opens how to say it. */
function Words({ answer }: { answer: Answer }) {
    const t = useTranslations('speaking.result');
    const [chosen, setChosen] = useState<number>();
    const corrections = answer.feedback?.corrections ?? [];
    const quotes = corrections.map(({ quote }) => quote);
    const marked = new Set(
        segmentsOf(tokensOf(answer.phrases ?? []), quotes).map(
            ({ quote }) => quote,
        ),
    );
    return (
        <>
            <Spoken
                phrases={answer.phrases}
                url={answer.recordingUrl}
                quotes={quotes}
                chosen={chosen}
                onChoose={(quote) =>
                    setChosen(quote === chosen ? undefined : quote)
                }
            />
            {corrections.length > 0 && (
                <ul className="grid gap-3 empty:hidden" aria-live="polite">
                    {corrections.map(
                        ({ quote, replacement, explanation }, i) => (
                            <li
                                key={i}
                                className={cn(
                                    'bg-muted break-inside-avoid gap-1 rounded-2xl px-4 py-3 print:grid',
                                    // What cannot be pressed in the text is always there.
                                    chosen === i || !marked.has(i)
                                        ? 'grid'
                                        : 'hidden',
                                )}
                            >
                                <p
                                    lang="en"
                                    className="flex flex-wrap items-center gap-x-2 font-semibold"
                                >
                                    <span className="sr-only">
                                        {t('was')}:{' '}
                                    </span>
                                    <del className="decoration-destructive/60 decoration-2">
                                        {quote}
                                    </del>
                                    <ArrowRight
                                        aria-hidden
                                        className="text-muted-foreground size-4 shrink-0"
                                    />
                                    <span className="sr-only">
                                        {t('better')}:{' '}
                                    </span>
                                    <ins className="text-success font-extrabold no-underline">
                                        {replacement}
                                    </ins>
                                </p>
                                <p className="text-muted-foreground font-medium text-pretty">
                                    {explanation}
                                </p>
                            </li>
                        ),
                    )}
                </ul>
            )}
        </>
    );
}

function Advice({
    sessionId,
    turn,
    feedback,
    silent,
    readAloud,
}: {
    sessionId: string;
    turn: number;
    feedback: Feedback;
    silent: boolean;
    readAloud: boolean;
}) {
    const t = useTranslations('speaking.result.answers');
    const { reasons, next, better } = feedback;
    return (
        <>
            {reasons.length > 0 && (
                <section className="grid gap-3">
                    <h5 className="break-after-avoid font-sans text-base font-extrabold">
                        {t('reasons')}
                    </h5>
                    <ul className="grid gap-3">
                        {reasons.map(({ quote, comment }, i) => (
                            <li
                                key={i}
                                className="grid break-inside-avoid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5"
                            >
                                <Quote
                                    aria-hidden
                                    className="text-skill-speaking mt-1 size-4"
                                />
                                <q
                                    lang="en"
                                    className="font-bold [quotes:none]"
                                >
                                    {quote}
                                </q>
                                <p className="col-start-2 font-medium text-pretty">
                                    {comment}
                                </p>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            {next.length > 0 && (
                <section className="grid gap-3">
                    <h5 className="break-after-avoid font-sans text-base font-extrabold">
                        {t(silent ? 'start' : 'next')}
                    </h5>
                    <ul className="grid gap-2">
                        {next.map((item) => (
                            <li
                                key={item}
                                className="grid break-inside-avoid grid-cols-[auto_1fr] gap-3 font-medium text-pretty"
                            >
                                <TrendingUp
                                    aria-hidden
                                    className="text-success mt-1 size-4"
                                />
                                {item}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            {better && (
                <section className="bg-level-b2-soft grid break-inside-avoid gap-2 rounded-2xl px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h5 className="break-after-avoid font-sans text-base font-extrabold">
                            {t('better')}
                        </h5>
                        {readAloud && (
                            <Hear sessionId={sessionId} turn={turn} />
                        )}
                    </div>
                    <p
                        lang="en"
                        className="text-lg leading-relaxed font-semibold text-pretty"
                    >
                        {better}
                    </p>
                </section>
            )}
        </>
    );
}

/** Reads the better version aloud. Goes away when there is no voice to read it. */
function Hear({ sessionId, turn }: { sessionId: string; turn: number }) {
    const t = useTranslations('speaking.result.answers');
    const message = useErrorMessage();
    const voice = useBetterVoice(sessionId, turn);
    const player = usePlayer();
    const { data: url, error, isPending } = voice;
    if (error instanceof ApiError && error.code === 'SPEAKING_UNAVAILABLE')
        return null;
    const playing = !!url && player.url === url && player.playing;
    const Icon = isPending ? LoaderCircle : playing ? Square : Volume2;
    const label = isPending ? 'loading' : playing ? 'stop' : 'play';
    function press() {
        if (isPending) return;
        if (playing) return player.pause();
        if (url) return player.play(url, 0);
        player.touch();
        voice.mutate(undefined, { onSuccess: (link) => player.play(link, 0) });
    }
    return (
        <div className="grid justify-items-end gap-1 print:hidden">
            <Button
                size="icon"
                variant="secondary"
                aria-label={t(label)}
                aria-busy={isPending}
                onClick={press}
                className="bg-card"
            >
                <Icon
                    aria-hidden
                    className={cn(
                        'size-5',
                        isPending && 'animate-spin motion-reduce:animate-none',
                    )}
                />
            </Button>
            <FormError>{error && message(error)}</FormError>
        </div>
    );
}
