'use client';

import { Check, LoaderCircle, RotateCcw, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { Note } from '@/components/note';
import { OpenPage } from '@/components/open-page';
import { Segments } from '@/components/segments';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { Answer, Grading, Session } from '../api/speaking';
import {
    isOpen,
    useDeleteRecordings,
    useGradeAgain,
    useSession,
} from '../hooks/use-sessions';
import { tokensOf } from '../utils/transcript';

/** One session after it is over: scores, what was said, and what to do better. */
export function Result({ id }: { id: string }) {
    const t = useTranslations('speaking');
    const session = useSession(id, true);
    return (
        <OpenPage
            query={session}
            back={{ href: '/speaking', text: t('title') }}
        >
            {(data) => <Page session={data} />}
        </OpenPage>
    );
}

function Page({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const all = useTranslations('speaking');
    const text = useExamText();
    const { grading, measures, seconds, createdAt, partCodes, mode } = session;
    const done = grading?.status === 'SUCCEEDED' && grading.feedback !== null;
    return (
        <Workspace
            title={t('title')}
            description={[
                session.testTitle,
                all(`history.mode.${mode}`),
                all('history.parts', { count: partCodes.length }),
                seconds !== null &&
                    t('time', {
                        minutes: Math.floor(seconds / 60),
                        seconds: seconds % 60,
                    }),
                text.date(createdAt),
            ]
                .filter(Boolean)
                .join(' · ')}
            back={{ href: '/speaking', text: all('title') }}
            actions={
                <Button variant="outline" asChild>
                    <Link href={`/speaking?test=${session.testId}`}>
                        <RotateCcw aria-hidden />
                        {t('again')}
                    </Link>
                </Button>
            }
        >
            <State session={session} />
            {done && <Scores session={session} grading={grading} />}
            {measures && measures.words > 0 && <Measures measures={measures} />}
            {done && <Advice feedback={grading.feedback!} />}
            {session.answers.length > 0 && <Transcript session={session} />}
        </Workspace>
    );
}

/** Why there is no score yet, or none at all. */
function State({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const message = useErrorMessage();
    const again = useGradeAgain(session.id);
    const { grading, status } = session;
    if (isOpen(session))
        return (
            <Note title={t('openTitle')}>
                <Link
                    href={`/speaking/${session.id}/room`}
                    className="text-brand-text font-bold underline"
                >
                    {t('open')}
                </Link>
            </Note>
        );
    if (status === 'FAILED')
        return (
            <Note tone="warning" title={t('brokenTitle')}>
                {t('brokenText')}
            </Note>
        );
    if (!grading)
        return (
            <Note tone="quiet" title={t('silentTitle')}>
                {t('silentText')}
            </Note>
        );
    if (grading.status === 'QUEUED')
        return (
            <Card
                role="status"
                className="items-center gap-3 px-6 py-10 text-center"
            >
                <LoaderCircle
                    aria-hidden
                    className="text-skill-speaking size-9 animate-spin motion-reduce:animate-none"
                />
                <h2 className="text-2xl">{t('gradingTitle')}</h2>
                <p className="text-muted-foreground font-semibold">
                    {t('gradingText')}
                </p>
            </Card>
        );
    if (grading.status === 'FAILED')
        return (
            <div className="grid justify-items-start gap-3">
                <Note tone="warning" title={t('failedTitle')}>
                    {t('failedText')}
                </Note>
                <FormError>{again.error && message(again.error)}</FormError>
                <MorphButton
                    phase={again.isPending ? 'busy' : 'idle'}
                    busyLabel={t('asking')}
                    onClick={() => again.mutate()}
                >
                    {t('gradeAgain')}
                </MorphButton>
            </div>
        );
    return null;
}

function Scores({ session, grading }: { session: Session; grading: Grading }) {
    const t = useTranslations('speaking.result');
    const { score, maxScore, criteria, feedback } = grading;
    const few = (session.measures?.words ?? 0) < 30;
    return (
        <Card className="gap-6 px-6 md:grid md:grid-cols-[15rem_1fr] md:items-start">
            <div className="grid justify-items-center gap-1 text-center">
                <p className="font-heading text-7xl leading-none font-extrabold tabular-nums">
                    {score?.toFixed(1)}
                    <span className="text-muted-foreground text-2xl">
                        /{maxScore}
                    </span>
                </p>
                <p className="text-muted-foreground text-sm font-semibold text-pretty">
                    {t('estimate')}
                </p>
                {(few || !session.complete) && (
                    <p className="text-muted-foreground mt-2 text-sm font-semibold text-pretty">
                        {t(few ? 'fewWords' : 'incomplete')}
                    </p>
                )}
            </div>
            <div className="grid gap-4">
                <p className="text-lg leading-relaxed font-semibold text-pretty">
                    {feedback!.summary}
                </p>
                <h2 className="font-sans text-lg font-extrabold">
                    {t('criteria', { count: criteria.length })}
                </h2>
                <ul className="divide-y">
                    {criteria.map(({ code, score, comment }) => (
                        <li
                            key={code}
                            className="grid gap-1.5 py-3 first:pt-0 last:pb-0"
                        >
                            <div className="flex justify-between gap-4 font-extrabold">
                                <h3 className="font-sans text-base">
                                    {t(`criterion.${code}`)}
                                </h3>
                                <span className="tabular-nums">
                                    {score.toFixed(1)}
                                </span>
                            </div>
                            <Progress
                                // The number above says the same.
                                aria-hidden="true"
                                value={(score / maxScore) * 100}
                                className="bg-muted *:bg-skill-speaking h-2"
                            />
                            <p className="font-medium">{comment}</p>
                        </li>
                    ))}
                </ul>
            </div>
        </Card>
    );
}

function Measures({
    measures,
}: {
    measures: NonNullable<Session['measures']>;
}) {
    const t = useTranslations('speaking.result');
    const { words, wordsPerMinute, longPauses, fillers } = measures;
    return (
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Tile text={t('words')} value={words} />
            <Tile text={t('pace')} value={wordsPerMinute} />
            <Tile text={t('pauses')} value={longPauses} />
            <Tile text={t('fillers')} value={fillers} />
        </dl>
    );
}

function Tile({ text, value }: { text: string; value: number }) {
    return (
        <div className="bg-card flex flex-col-reverse justify-end rounded-2xl border px-4 py-3 shadow-sm">
            <dt className="text-muted-foreground text-sm font-semibold">
                {text}
            </dt>
            <dd className="font-heading text-2xl leading-tight font-extrabold tabular-nums">
                {value}
            </dd>
        </div>
    );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="grid gap-3">
            <h2 className="font-sans text-lg font-extrabold">{title}</h2>
            {children}
        </section>
    );
}

function Advice({ feedback }: { feedback: NonNullable<Grading['feedback']> }) {
    const t = useTranslations('speaking.result');
    const { strengths, corrections, upgrade, phrases } = feedback;
    const ignored = (feedback as { ignored?: string[] }).ignored ?? [];
    return (
        <Card className="gap-7 px-6 font-medium break-words">
            {ignored.length > 0 && (
                <Note title={t('ignoredTitle')}>
                    <ul lang="en" className="grid gap-1">
                        {ignored.map((passage) => (
                            <li key={passage}>“{passage}”</li>
                        ))}
                    </ul>
                </Note>
            )}
            {strengths.length > 0 && (
                <Part title={t('strengths')}>
                    <ul className="grid gap-2">
                        {strengths.map((strength) => (
                            <li key={strength} className="flex gap-2.5">
                                <Check
                                    aria-hidden="true"
                                    strokeWidth={3}
                                    className="text-success mt-1 size-4 shrink-0"
                                />
                                <span className="min-w-0">{strength}</span>
                            </li>
                        ))}
                    </ul>
                </Part>
            )}
            {corrections.length > 0 && (
                <Part title={t('corrections', { count: corrections.length })}>
                    <ol className="grid gap-2.5 md:grid-cols-2">
                        {corrections.map(
                            ({ quote, replacement, explanation }, i) => (
                                <li
                                    key={i}
                                    className="grid content-start gap-1 rounded-2xl border-2 px-4 py-3"
                                >
                                    <p lang="en">
                                        <span className="sr-only">
                                            {t('was')}:{' '}
                                        </span>
                                        <del className="text-muted-foreground decoration-destructive decoration-2">
                                            {quote}
                                        </del>
                                        <span aria-hidden="true"> → </span>
                                        <span className="sr-only">
                                            . {t('better')}:{' '}
                                        </span>
                                        <ins className="font-extrabold no-underline">
                                            {replacement}
                                        </ins>
                                    </p>
                                    <p className="text-muted-foreground text-[0.9375rem]">
                                        {explanation}
                                    </p>
                                </li>
                            ),
                        )}
                    </ol>
                </Part>
            )}
            {upgrade && (
                <section className="bg-level-b2-soft grid gap-2 rounded-3xl px-5 py-4">
                    <h2 className="font-heading text-xl font-extrabold">
                        {t('upgrade')}
                    </h2>
                    <p lang="en" className="text-[1.0625rem] font-bold">
                        {upgrade.text}
                    </p>
                    <p>{upgrade.explanation}</p>
                </section>
            )}
            {phrases.length > 0 && (
                <Part title={t('phrases')}>
                    <dl className="grid gap-2 md:grid-cols-2">
                        {phrases.map(({ phrase, meaning }) => (
                            <div key={phrase}>
                                <dt lang="en" className="font-extrabold">
                                    {phrase}
                                </dt>
                                <dd className="text-muted-foreground">
                                    {meaning}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </Part>
            )}
        </Card>
    );
}

function Transcript({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const text = useExamText();
    const codes = [...new Set(session.answers.map(({ partCode }) => partCode))];
    const [chosen, setChosen] = useState(codes[0]);
    const weak = session.measures?.weakWords ?? [];
    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
            <Card className="gap-5 px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-2xl">{t('transcript')}</h2>
                    {codes.length > 1 && (
                        <Segments
                            label={t('part')}
                            value={chosen}
                            items={codes.map((code) => ({
                                value: code,
                                text: text.part(code, false),
                            }))}
                            onChange={setChosen}
                        />
                    )}
                </div>
                <ol className="grid gap-6">
                    {session.answers
                        .filter(({ partCode }) => partCode === chosen)
                        .map((answer) => (
                            <Turn key={answer.turn} answer={answer} />
                        ))}
                </ol>
                <Recordings session={session} />
            </Card>
            {weak.length > 0 && (
                <Card className="gap-3 px-6">
                    <h2 className="font-sans text-lg font-extrabold">
                        {t('weakTitle')}
                    </h2>
                    <p className="text-muted-foreground text-sm font-semibold">
                        {t('weakText')}
                    </p>
                    <ul lang="en" className="flex flex-wrap gap-2">
                        {weak.map((word) => (
                            <li key={word}>
                                <Badge
                                    variant="secondary"
                                    className="bg-destructive-soft text-foreground rounded-full px-3 py-1 text-sm font-bold"
                                >
                                    {word}
                                </Badge>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}
        </div>
    );
}

function Turn({ answer }: { answer: Answer }) {
    const t = useTranslations('speaking.result');
    const { question, followUp, phrases, recordingUrl } = answer;
    const tokens = phrases ? tokensOf(phrases) : [];
    return (
        <li className="grid gap-2">
            <p className="font-semibold">
                <span className="text-muted-foreground font-extrabold">
                    {t('examiner')}
                    {followUp && ` (${t('followUp')})`}:
                </span>{' '}
                <span lang="en">{question}</span>
            </p>
            <p className="leading-[1.95] font-semibold">
                <span className="text-skill-speaking font-extrabold">
                    {t('you')}:
                </span>{' '}
                {phrases === null ? (
                    <em className="text-muted-foreground">{t('unheard')}</em>
                ) : !tokens.length ? (
                    <em className="text-muted-foreground">{t('silence')}</em>
                ) : (
                    <span lang="en">
                        {tokens.map((token, i) => {
                            if (token.kind === 'word')
                                return token.weak ? (
                                    <span key={i}>
                                        <mark
                                            title={t('accuracy', {
                                                score: Math.round(
                                                    token.accuracy!,
                                                ),
                                            })}
                                            className="decoration-destructive bg-transparent text-inherit underline decoration-wavy decoration-2 underline-offset-4"
                                        >
                                            {token.text}
                                        </mark>{' '}
                                    </span>
                                ) : (
                                    `${token.text} `
                                );
                            return (
                                <span
                                    key={i}
                                    className="bg-warning-soft text-warning mr-1.5 inline-block rounded-full px-2.5 text-sm leading-6 font-bold"
                                >
                                    {token.kind === 'pause'
                                        ? t('pause', { seconds: token.seconds })
                                        : token.text}
                                </span>
                            );
                        })}
                    </span>
                )}
            </p>
            {recordingUrl && (
                <audio
                    controls
                    preload="none"
                    src={recordingUrl}
                    aria-label={t('listen')}
                    className="h-10 w-full max-w-md"
                />
            )}
        </li>
    );
}

function Recordings({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const text = useExamText();
    const remove = useDeleteRecordings(session.id);
    const [open, setOpen] = useState(false);
    const until = session.answers.find(
        ({ recordingExpiresAt }) => recordingExpiresAt,
    )?.recordingExpiresAt;
    if (!until) return null;
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-muted-foreground text-sm font-semibold">
                {t('kept', { date: text.date(until) })}
            </p>
            <AlertDialog open={open} onOpenChange={setOpen}>
                <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm">
                        <Trash2 aria-hidden />
                        {t('delete')}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('deleteText')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <FormError>
                        {remove.error && message(remove.error)}
                    </FormError>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {content('cancel')}
                        </AlertDialogCancel>
                        <MorphButton
                            variant="destructive"
                            phase={remove.isPending ? 'busy' : 'idle'}
                            busyLabel={t('deleting')}
                            onClick={() =>
                                remove.mutate(undefined, {
                                    onSuccess: () => setOpen(false),
                                })
                            }
                        >
                            {t('delete')}
                        </MorphButton>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
