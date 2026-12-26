'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, CloudOff, Flag, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useState } from 'react';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import {
    submitAttempt,
    type Attempt as OpenAttempt,
    type Paper,
} from '../api/attempts';
import { useActivityLog } from '../hooks/use-activity-log';
import { useAnswers } from '../hooks/use-answers';
import { useAttemptText } from '../hooks/use-attempt-text';
import {
    attemptKey,
    attemptsKey,
    resultKey,
    useAttempt,
    usePaper,
} from '../hooks/use-attempts';
import { useIsPast } from '../hooks/use-countdown';
import { usePlace } from '../hooks/use-place';
import { useRetake } from '../hooks/use-retake';
import { useToast } from '../hooks/use-toast';
import {
    countOf,
    isAnswered,
    questionsOf,
    sameAnswer,
} from '../utils/questions';
import { AnswerField } from './answer-field';
import { AttemptClock } from './attempt-clock';
import { PaperSection, QuestionBlock } from './paper-section';
import { QuestionBar, type Look } from './question-bar';
import { ReportDialog, ReportQuestion, type About } from './report-dialog';
import { SubmitDialog } from './submit-dialog';
import { TimeUpDialog } from './time-up-dialog';

/** Taking a test, one part at a time. */
export function Attempt({
    id,
    appVersion,
}: {
    id: string;
    /** Kept with what the learner does. */
    appVersion?: string;
}) {
    const attempt = useAttempt(id);
    const paper = usePaper(id);
    const back = useBack(attempt.data);
    return (
        <OpenPage bare query={attempt} back={back}>
            {(attempt) =>
                attempt.status === 'ABANDONED' ? (
                    <Abandoned attempt={attempt} />
                ) : attempt.status !== 'IN_PROGRESS' ? (
                    <ToResult id={id} />
                ) : (
                    <OpenPage bare query={paper} back={back}>
                        {(data) => (
                            <Taking
                                attempt={attempt}
                                paper={data}
                                renew={() => paper.refetch()}
                                appVersion={appVersion}
                            />
                        )}
                    </OpenPage>
                )
            }
        </OpenPage>
    );
}

/** A placement test was opened from its own page, and leads back there. */
function useBack(attempt?: OpenAttempt) {
    const practice = useTranslations('practice');
    const placement = useTranslations('placement');
    return attempt?.mode === 'PLACEMENT'
        ? { href: '/placement', text: placement('title') }
        : { href: '/practice', text: practice('title') };
}

function ToResult({ id }: { id: string }) {
    const router = useRouter();
    // Replaced, so that going back does not lead here and forward again.
    useEffect(() => router.replace(`/attempts/${id}/result`), [router, id]);
    return null;
}

function Abandoned({ attempt }: { attempt: OpenAttempt }) {
    const t = useTranslations('practice');
    const message = useErrorMessage();
    const back = useBack(attempt);
    const { retake, isPending, isSuccess, error } = useRetake(attempt);
    // Taken again as practice it would no longer say where the learner starts.
    if (attempt.mode === 'PLACEMENT')
        return (
            <StatusScreen
                mood="sad"
                title={t('attempt.abandonedTitle')}
                text={t('attempt.abandonedText')}
            >
                <Button asChild>
                    <Link href={back.href}>{back.text}</Link>
                </Button>
            </StatusScreen>
        );
    return (
        <StatusScreen
            mood="sad"
            title={t('attempt.abandonedTitle')}
            text={t('attempt.abandonedText')}
        >
            <MorphButton
                phase={isPending || isSuccess ? 'busy' : 'idle'}
                busyLabel={t('start.starting')}
                onClick={retake}
            >
                {t('attempt.again')}
            </MorphButton>
            <Button variant="outline" asChild>
                <Link href="/practice">{t('start.others')}</Link>
            </Button>
            <FormError>{error && message(error)}</FormError>
        </StatusScreen>
    );
}

/** Some answers did not arrive, and the server only grades what it has. */
class Unsent extends Error {}

/** How long after the deadline the server still takes answers that were on their way. */
const graceMs = 30_000;

function Taking({
    attempt,
    paper,
    renew,
    appVersion,
}: {
    attempt: OpenAttempt;
    paper: Paper;
    renew: () => unknown;
    appVersion?: string;
}) {
    const t = useTranslations('practice.attempt');
    const back = useBack(attempt);
    const text = useAttemptText();
    const message = useErrorMessage();
    const router = useRouter();
    const queries = useQueryClient();
    const toast = useToast();
    const saving = useAnswers(attempt);
    const { answers } = saving;

    const { sections } = paper;
    const { section, target, current, setCurrent, openPart, ...place } =
        usePlace(sections);
    const activity = useActivityLog(attempt.id, paper, section, appVersion);
    function change(id: string, patch: Parameters<typeof saving.change>[1]) {
        saving.change(id, patch);
        activity.change(id, answers.get(id), patch);
    }
    function openQuestion(id: string) {
        activity.view(id, 'BAR');
        place.openQuestion(id);
    }
    const items = questionsOf(section);
    const [asking, ask] = useState(false);
    const [reporting, report] = useState<About | null>(null);

    const { deadlineAt } = attempt;
    const refusedAt =
        deadlineAt && new Date(Date.parse(deadlineAt) + graceMs).toISOString();
    const pastDeadline = useIsPast(deadlineAt);
    const pastGrace = useIsPast(refusedAt);
    const [openedLate] = useState(pastDeadline);
    // The clock of the server decides, also when the one of this page runs behind.
    const late = pastGrace || saving.state === 'expired';
    const timeUp = pastDeadline || late;
    const stored = new Map(
        attempt.sections
            .flatMap(({ answers }) => answers)
            .map((answer) => [answer.questionId, answer]),
    );
    // A flag that did not arrive costs nothing.
    const missed = saving.unsent.filter(
        (id) => !sameAnswer(answers.get(id), stored.get(id)),
    );
    const lost = late && missed.length > 0;

    const judged = sections.some(({ skill }) =>
        ['LISTENING', 'READING'].includes(skill),
    );
    const submit = useMutation({
        mutationFn: async () => {
            // Too late to send anything, so only what the server has can be submitted.
            if (!late && !(await saving.flush())) throw new Unsent();
            return submitAttempt(attempt.id);
        },
        // Offline it has to say so, instead of waiting without a word.
        networkMode: 'always',
        onSuccess: (result) => {
            saving.clear();
            activity.finish();
            if (timeUp && !openedLate && !lost) toast.success('timeUp');
            queries.setQueryData(resultKey(attempt.id), result);
            void queries.invalidateQueries({
                queryKey: attemptKey(attempt.id),
                refetchType: 'none',
            });
            void queries.invalidateQueries({ queryKey: attemptsKey });
            // Asked there before the score is seen, and only this once.
            router.replace(
                attempt.mode === 'PLACEMENT'
                    ? back.href
                    : `/attempts/${attempt.id}/result${judged ? '?confirm=1' : ''}`,
            );
        },
    });
    const busy = submit.isPending || submit.isSuccess;
    const onTimeUp = useEffectEvent(() => {
        // What did not arrive is the learner's to see first, and to copy.
        if (!busy && !lost) submit.mutate();
    });
    const ending = timeUp && !openedLate;
    const allSent = saving.unsent.length === 0;
    useEffect(() => {
        if (!ending) return;
        onTimeUp();
        const again = () => onTimeUp();
        window.addEventListener('online', again);
        return () => window.removeEventListener('online', again);
        // Tried again when the last answer has arrived, or no longer can.
    }, [ending, allSent, late]);

    const problem =
        submit.error instanceof Unsent
            ? t('unsent', { count: saving.unsent.length })
            : submit.error
              ? message(submit.error)
              : undefined;

    const all = sections.flatMap(questionsOf);
    const looks = new Map<string, Look>(
        all.map(({ id }) => [
            id,
            isAnswered(answers.get(id)) ? 'answered' : 'blank',
        ]),
    );
    const flagged = new Set(
        all
            .filter(({ id }) => answers.get(id)?.markedForReview)
            .map(({ id }) => id),
    );
    const done = (list: typeof all) =>
        countOf(list.filter(({ id }) => looks.get(id) === 'answered'));
    const several = new Set(sections.map(({ skill }) => skill)).size > 1;
    const partCodes = sections.map((part) => part.partCode);

    return (
        <div className="flex h-dvh flex-col">
            <header className="bg-card flex items-center gap-2 border-b px-2 py-2 md:gap-4 md:px-4">
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-brand-text shrink-0"
                    asChild
                >
                    <Link href={back.href} aria-label={back.text}>
                        <ArrowLeft aria-hidden="true" className="size-5" />
                    </Link>
                </Button>
                <div className="min-w-0 flex-1">
                    <h1 className="truncate font-sans text-base font-extrabold">
                        {paper.title}
                    </h1>
                    <p className="text-muted-foreground truncate text-sm font-semibold">
                        <span className="max-lg:hidden">
                            {paper.examCode} ·{' '}
                            {text.parts({ ...paper, partCodes })}
                        </span>
                        <span className="lg:hidden">
                            {text.part(section.partCode)}
                        </span>
                    </p>
                </div>
                <SaveState {...saving} />
                {deadlineAt && <AttemptClock deadlineAt={deadlineAt} />}
                <MorphButton
                    phase={busy ? 'busy' : 'idle'}
                    busyLabel={t('submitting')}
                    onClick={() => ask(true)}
                    className="shrink-0"
                    aria-label={t(busy ? 'submitting' : 'submit')}
                >
                    <span className="max-sm:hidden">{t('submit')}</span>
                    <span className="sm:hidden">{t('submitShort')}</span>
                </MorphButton>
            </header>
            {!timeUp && <Unsaved {...saving} />}
            <main
                className="flex min-h-0 flex-1 flex-col"
                onFocus={({ target }) => {
                    const question = target.closest('[id^="q-"]')?.id.slice(2);
                    if (!question) return;
                    setCurrent(question);
                    activity.view(question, 'FOCUS');
                }}
                onBlur={activity.settleTyping}
                {...activity.sounds}
            >
                <PaperSection
                    section={section}
                    renew={renew}
                    target={target}
                    progress={`${done(items)}/${countOf(items)}`}
                    header={
                        sections.length > 1 && (
                            <Tabs
                                value={section.partCode}
                                onValueChange={(code) => openPart(code)}
                            >
                                <TabsList aria-label={t('parts')}>
                                    {partCodes.map((code) => (
                                        <TabsTrigger key={code} value={code}>
                                            {text.part(code, several)}
                                        </TabsTrigger>
                                    ))}
                                </TabsList>
                            </Tabs>
                        )
                    }
                    renderQuestion={(item) => (
                        <QuestionBlock
                            key={item.id}
                            item={item}
                            renew={renew}
                            action={
                                <div className="-mr-3 flex shrink-0">
                                    <ReportQuestion
                                        label={item.label}
                                        onReport={() =>
                                            report({ question: item })
                                        }
                                    />
                                    <MarkButton
                                        label={item.label}
                                        marked={flagged.has(item.id)}
                                        onChange={(markedForReview) =>
                                            change(item.id, { markedForReview })
                                        }
                                    />
                                </div>
                            }
                        >
                            {(labelledBy) => (
                                <AnswerField
                                    group={item.group}
                                    question={item.question}
                                    value={answers.get(item.id)}
                                    labelledBy={labelledBy}
                                    disabled={busy || timeUp}
                                    onChange={(patch) => change(item.id, patch)}
                                />
                            )}
                        </QuestionBlock>
                    )}
                />
            </main>
            <QuestionBar
                sections={sections}
                section={section}
                current={current}
                looks={looks}
                flagged={flagged}
                onOpen={openQuestion}
                onSubmit={() => ask(true)}
            >
                {t('ofPart', { done: done(items), total: countOf(items) })}
                {sections.length > 1 &&
                    ` · ${t('ofAll', { done: done(all), total: countOf(all) })}`}
            </QuestionBar>
            <SubmitDialog
                open={asking && !timeUp}
                onOpenChange={(next) => {
                    submit.reset();
                    ask(next);
                }}
                sections={sections}
                looks={looks}
                flagged={flagged}
                busy={busy}
                error={problem}
                onOpen={openQuestion}
                onConfirm={() => submit.mutate()}
            />
            <ReportDialog
                attemptId={attempt.id}
                about={busy || timeUp ? null : reporting}
                submitted={false}
                onClose={() => report(null)}
            />
            {timeUp && (
                <TimeUpDialog
                    attempt={attempt}
                    sections={sections}
                    answers={answers}
                    unsent={late ? missed : saving.unsent}
                    refusedAt={refusedAt}
                    late={late}
                    busy={busy}
                    error={submit.error instanceof Unsent ? undefined : problem}
                    onSubmit={() => submit.mutate()}
                />
            )}
        </div>
    );
}

function MarkButton({
    label,
    marked,
    onChange,
}: {
    label: string;
    marked: boolean;
    onChange: (marked: boolean) => void;
}) {
    const t = useTranslations('practice.attempt');
    return (
        <Button
            variant="ghost"
            aria-pressed={marked}
            aria-label={t('markOne', { label })}
            onClick={() => onChange(!marked)}
            className={cn(
                'text-muted-foreground shrink-0 gap-1.5 px-3 text-sm',
                marked && 'text-warning hover:text-warning',
            )}
        >
            <Flag aria-hidden="true" className={cn(marked && 'fill-current')} />
            <span className="max-sm:hidden">
                {t(marked ? 'marked' : 'mark')}
            </span>
        </Button>
    );
}

type Saving = ReturnType<typeof useAnswers>;

function SaveState({ state, savedAt }: Saving) {
    const t = useTranslations('practice.attempt');
    const text = useAttemptText();
    const safe = state === 'saved';
    const moving = state === 'waiting' || state === 'saving';
    return (
        <p
            aria-live="polite"
            className={cn(
                'flex shrink-0 items-center gap-1.5 text-sm font-bold tabular-nums',
                safe
                    ? 'text-success'
                    : moving
                      ? 'text-muted-foreground'
                      : 'text-warning',
            )}
        >
            {safe ? (
                <Check aria-hidden="true" className="size-4" />
            ) : (
                !moving && <CloudOff aria-hidden="true" className="size-4" />
            )}
            <span className="max-sm:sr-only">
                {safe
                    ? savedAt
                        ? t('savedAt', { time: text.time(savedAt) })
                        : t('saved')
                    : t(moving ? 'saving' : 'unsaved')}
            </span>
        </p>
    );
}

/** Stays in sight until every answer has arrived. */
function Unsaved({ state, unsent, error, durable, flush }: Saving) {
    const t = useTranslations('practice.attempt');
    const message = useErrorMessage();
    const count = unsent.length;
    const trouble = state === 'offline' || state === 'failed';
    return (
        <div role="status">
            {trouble && count > 0 && (
                <div className="bg-warning-soft text-warning flex flex-wrap items-center gap-x-3 px-4 py-1.5 text-sm font-bold md:px-6">
                    <TriangleAlert
                        aria-hidden="true"
                        className="size-4 shrink-0"
                    />
                    <p className="min-w-0 flex-1 basis-52 py-1.5">
                        {!durable
                            ? t('unsafe', { count, reason: message(error) })
                            : state === 'offline'
                              ? t('offline', { count })
                              : t('failed', { count, reason: message(error) })}
                    </p>
                    {state === 'failed' && (
                        <Button
                            variant="link"
                            className="text-warning px-2 underline"
                            onClick={() => void flush()}
                        >
                            {t('retry')}
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
