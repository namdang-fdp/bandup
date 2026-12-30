'use client';

import {
    ArrowRight,
    AudioLines,
    BookA,
    Check,
    ChevronDown,
    Download,
    Gauge,
    Hourglass,
    LoaderCircle,
    MessageCircleMore,
    PenLine,
    RotateCcw,
    Trash2,
    type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { HelpTip } from '@/components/help-tip';
import { Note } from '@/components/note';
import { OpenPage } from '@/components/open-page';
import { SaveCards } from '@/components/save-cards';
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
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { Answer, Grading, Session } from '../api/speaking';
import {
    isOpen,
    useDeleteRecordings,
    useGradeAgain,
    useSession,
} from '../hooks/use-sessions';
import { topicOf } from '../utils/topic';
import { clearlyNot, tokensOf } from '../utils/transcript';
import { AlleyLink } from './alley-link';
import { Clip, PlayerProvider, usePlayer } from './result-player';

type Feedback = NonNullable<Grading['feedback']>;

/** One session after it is over: the score, what to do better, and what was said. */
export function Result({ id }: { id: string }) {
    const t = useTranslations('speaking');
    const session = useSession(id, true);
    return (
        <OpenPage
            query={session}
            back={{ href: '/speaking', text: t('title') }}
        >
            {(data) => (
                <PlayerProvider>
                    <Page session={data} />
                </PlayerProvider>
            )}
        </OpenPage>
    );
}

function Page({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const all = useTranslations('speaking');
    const text = useExamText();
    const { grading } = session;
    const done = grading?.status === 'SUCCEEDED' && grading.feedback !== null;
    const topic =
        session.testTitle === null
            ? all('history.testRemoved')
            : topicOf(session.testTitle);

    /** Every browser saves what it prints as a PDF, with real text in it. */
    function save() {
        const before = document.title;
        const date = text.date(session.createdAt).replaceAll('/', '-');
        document.title = `BandUp ${t('title')} ${topic} ${date}`;
        window.addEventListener('afterprint', () => (document.title = before), {
            once: true,
        });
        window.print();
    }
    return (
        <Workspace
            title={t('title')}
            description={`${session.examCode} · ${topic}`}
            back={{ href: '/speaking', text: all('title') }}
            actions={
                <div className="flex flex-wrap gap-3 print:hidden">
                    {!isOpen(session) && <AlleyLink>{t('alley')}</AlleyLink>}
                    {done && (
                        <Button variant="outline" onClick={save}>
                            <Download aria-hidden />
                            {t('pdf')}
                        </Button>
                    )}
                    {session.testTitle !== null && (
                        <Button asChild>
                            <Link href={`/speaking/new?test=${session.testId}`}>
                                <RotateCcw aria-hidden />
                                {t('again')}
                            </Link>
                        </Button>
                    )}
                </div>
            }
        >
            <State session={session} />
            {done && <Scores session={session} grading={grading} />}
            <Details
                session={session}
                feedback={done ? grading.feedback : null}
            />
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

/** The score, and where it comes from. The reasons open one by one. */
function Scores({ session, grading }: { session: Session; grading: Grading }) {
    const t = useTranslations('speaking.result');
    const { score, maxScore, criteria, feedback } = grading;
    const few = (session.measures?.words ?? 0) < 30;
    const lowest = Math.min(...criteria.map((item) => item.score));
    const alike = criteria.every((item) => item.score === lowest);
    // The weakest one is what helps most, so it stands open.
    const weakest = alike
        ? undefined
        : criteria.find((item) => item.score === lowest)?.code;
    const [open, setOpen] = useState<string | undefined>(weakest);
    return (
        <Card className="overflow-hidden border-0 p-0 shadow-lg md:grid md:grid-cols-[19rem_1fr] md:gap-0 print:grid print:grid-cols-[13rem_1fr] print:border print:shadow-none">
            <div className="bg-skill-speaking grid content-center justify-items-center gap-5 px-6 py-9 text-center text-white">
                <Dial share={(score ?? 0) / maxScore}>
                    <span className="font-heading text-6xl leading-none font-extrabold tabular-nums">
                        {score?.toFixed(1)}
                    </span>
                    <span className="text-lg font-bold text-white/75">
                        /{maxScore}
                    </span>
                </Dial>
                <p className="flex items-center gap-1 text-sm font-bold text-white/85">
                    {t('estimate')}
                    <HelpTip
                        about={t('estimate')}
                        className="text-white/80 hover:text-white"
                    >
                        {t('estimateText')}
                        {few && ` ${t('fewWords')}`}
                        {!session.complete && ` ${t('incomplete')}`}
                    </HelpTip>
                </p>
            </div>
            <div className="grid content-start gap-5 px-6 py-7 md:px-8">
                <p className="text-xl leading-snug font-bold text-pretty">
                    {feedback!.summary}
                </p>
                <ul className="grid gap-1">
                    {criteria.map(({ code, score, comment }) => {
                        const on = open === code;
                        const low = code === weakest;
                        return (
                            <li key={code} className="break-inside-avoid">
                                <button
                                    type="button"
                                    aria-expanded={on}
                                    onClick={() =>
                                        setOpen(on ? undefined : code)
                                    }
                                    className="hover:bg-accent focus-visible:ring-ring/50 -mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[minmax(0,9.5rem)_1fr_auto_auto] items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-[3px] max-sm:grid-cols-[1fr_auto_auto]"
                                >
                                    <span className="font-extrabold">
                                        {t(`criterion.${code}`)}
                                    </span>
                                    <span
                                        aria-hidden
                                        className="bg-muted h-2.5 overflow-hidden rounded-full max-sm:order-last max-sm:col-span-full"
                                    >
                                        <span
                                            className={cn(
                                                'block h-full rounded-full',
                                                low
                                                    ? 'bg-chart-3'
                                                    : 'bg-skill-speaking',
                                            )}
                                            style={{
                                                width: `${(score / maxScore) * 100}%`,
                                            }}
                                        />
                                    </span>
                                    <span className="w-9 text-right text-lg font-extrabold tabular-nums">
                                        {score.toFixed(1)}
                                    </span>
                                    <ChevronDown
                                        aria-hidden
                                        className={cn(
                                            'text-muted-foreground size-5 transition-transform duration-200 print:hidden',
                                            on && 'rotate-180',
                                        )}
                                    />
                                </button>
                                <p
                                    className={cn(
                                        'pb-2.5 leading-relaxed font-medium text-pretty print:block',
                                        !on && 'hidden',
                                    )}
                                >
                                    {comment}
                                </p>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </Card>
    );
}

/** A ring that fills up to the score. */
function Dial({
    share,
    children,
}: {
    share: number;
    children: React.ReactNode;
}) {
    return (
        <div className="relative grid size-44 place-items-center">
            <svg
                viewBox="0 0 100 100"
                aria-hidden
                className="absolute inset-0 size-full -rotate-90"
            >
                <circle
                    cx={50}
                    cy={50}
                    r={44}
                    fill="none"
                    strokeWidth={8}
                    className="stroke-white/20"
                />
                <circle
                    cx={50}
                    cy={50}
                    r={44}
                    fill="none"
                    strokeWidth={8}
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={`${share * 100} 100`}
                    className="animate-ring stroke-sun motion-reduce:animate-none print:animate-none"
                />
            </svg>
            <p className="flex items-baseline">{children}</p>
        </div>
    );
}

function Details({
    session,
    feedback,
}: {
    session: Session;
    feedback: Feedback | null;
}) {
    const t = useTranslations('speaking.result');
    const fixes = feedback && (feedback.corrections.length || feedback.upgrade);
    const phrases = feedback?.phrases ?? [];
    const spoken = session.answers.length > 0;
    const tabs = [
        fixes && {
            value: 'fix',
            icon: PenLine,
            text: t('tab.fix'),
            count: feedback.corrections.length,
        },
        spoken && {
            value: 'listen',
            icon: AudioLines,
            text: t('tab.listen'),
            count: 0,
        },
        phrases.length && {
            value: 'phrases',
            icon: BookA,
            text: t('tab.phrases'),
            count: phrases.length,
        },
    ].filter((tab) => !!tab);
    if (!tabs.length) return null;
    return (
        <Tabs defaultValue={tabs[0].value} className="gap-5">
            <TabsList className="bg-muted h-auto w-full max-w-full [scrollbar-width:none] justify-start gap-1 overflow-x-auto rounded-full p-1.5 sm:w-fit print:hidden">
                {tabs.map(({ value, icon: Icon, text, count }) => (
                    <TabsTrigger
                        key={value}
                        value={value}
                        className="data-[state=active]:bg-card data-[state=active]:text-brand-text text-muted-foreground h-11 flex-auto gap-2 rounded-full px-4 text-[0.9375rem] font-extrabold data-[state=active]:shadow-sm"
                    >
                        <Icon aria-hidden className="size-[1.125rem]" />
                        {text}
                        {count > 0 && (
                            <span className="bg-brand-soft text-brand-text rounded-full px-2 text-xs leading-5 tabular-nums">
                                {count}
                            </span>
                        )}
                    </TabsTrigger>
                ))}
            </TabsList>
            {/* All of them are in the page, so that all of them are in the PDF. */}
            {fixes ? (
                <Panel value="fix" title={t('tab.fix')}>
                    <Fixes feedback={feedback} />
                </Panel>
            ) : null}
            {spoken && (
                <Panel value="listen" title={t('tab.listen')}>
                    <Listen session={session} />
                </Panel>
            )}
            {phrases.length > 0 && (
                <Panel value="phrases" title={t('tab.phrases')}>
                    <Phrases session={session} phrases={phrases} />
                </Panel>
            )}
        </Tabs>
    );
}

function Panel({
    value,
    title,
    children,
}: {
    value: string;
    title: string;
    children: React.ReactNode;
}) {
    return (
        <TabsContent
            value={value}
            forceMount
            className="grid gap-5 data-[state=inactive]:hidden print:data-[state=inactive]:grid"
        >
            <h2 className="hidden text-2xl print:block">{title}</h2>
            {children}
        </TabsContent>
    );
}

/** What the learner said, and how it is said. */
function Fixes({ feedback }: { feedback: Feedback }) {
    const t = useTranslations('speaking.result');
    const { corrections, upgrade, strengths, ignored } = feedback;
    return (
        <>
            {corrections.length > 0 && (
                <ol className="grid gap-4">
                    {corrections.map(
                        ({ quote, replacement, explanation }, i) => (
                            <li
                                key={i}
                                className="bg-card grid break-inside-avoid gap-3 rounded-3xl border p-5 shadow-sm md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-5"
                            >
                                <p
                                    lang="en"
                                    className="bg-destructive-soft rounded-2xl px-4 py-3 font-semibold"
                                >
                                    <span className="sr-only">
                                        {t('was')}:{' '}
                                    </span>
                                    <del className="decoration-destructive/60 decoration-2">
                                        {quote}
                                    </del>
                                </p>
                                <ArrowRight
                                    aria-hidden
                                    className="text-muted-foreground size-5 max-md:hidden"
                                />
                                <p
                                    lang="en"
                                    className="bg-success-soft rounded-2xl px-4 py-3 font-extrabold"
                                >
                                    <span className="sr-only">
                                        {t('better')}:{' '}
                                    </span>
                                    <ins className="no-underline">
                                        {replacement}
                                    </ins>
                                </p>
                                <p className="text-muted-foreground font-medium text-pretty md:col-span-full">
                                    {explanation}
                                </p>
                            </li>
                        ),
                    )}
                </ol>
            )}
            {upgrade && (
                <section className="bg-level-b2-soft grid break-inside-avoid gap-2 rounded-3xl px-6 py-5">
                    <h3 className="font-heading flex items-center gap-1.5 text-xl font-extrabold">
                        {t('upgrade')}
                        <HelpTip about={t('upgrade')}>
                            {upgrade.explanation}
                        </HelpTip>
                    </h3>
                    <p
                        lang="en"
                        className="text-lg leading-relaxed font-bold text-pretty"
                    >
                        {upgrade.text}
                    </p>
                </section>
            )}
            {strengths.length > 0 && (
                <ul className="flex flex-wrap gap-2.5">
                    {strengths.map((strength) => (
                        <li
                            key={strength}
                            className="bg-success-soft flex items-start gap-2 rounded-2xl px-4 py-2.5 font-semibold"
                        >
                            <Check
                                aria-hidden
                                strokeWidth={3}
                                className="text-success mt-1 size-4 shrink-0"
                            />
                            {strength}
                        </li>
                    ))}
                </ul>
            )}
            {ignored.length > 0 && (
                <Note tone="quiet" title={t('ignoredTitle')}>
                    <ul lang="en" className="grid gap-1">
                        {ignored.map((passage) => (
                            <li key={passage}>“{passage}”</li>
                        ))}
                    </ul>
                </Note>
            )}
        </>
    );
}

function Listen({ session }: { session: Session }) {
    const t = useTranslations('speaking.result');
    const text = useExamText();
    const { answers, measures } = session;
    const player = usePlayer();
    const codes = [...new Set(answers.map(({ partCode }) => partCode))];
    return (
        <>
            {measures && measures.words > 0 && <Measures measures={measures} />}
            {!!measures?.weakWords.length && (
                <section className="flex flex-wrap items-center gap-2.5">
                    <h3 className="mr-1 flex items-center gap-1 font-sans text-base font-extrabold">
                        {t('weakTitle')}
                        <HelpTip about={t('weakTitle')}>
                            {t('weakText')}
                        </HelpTip>
                    </h3>
                    {measures.weakWords.map((word) => {
                        const place = clearlyNot(answers, word);
                        return (
                            <button
                                key={word}
                                type="button"
                                lang="en"
                                disabled={!place}
                                onClick={() =>
                                    place &&
                                    player.play(
                                        place.url,
                                        Math.max(0, place.at - 0.15),
                                        place.length + 0.35,
                                    )
                                }
                                className="bg-destructive-soft focus-visible:ring-ring/50 enabled:hover:bg-destructive/15 flex h-10 items-center gap-2 rounded-full px-4 font-bold transition-colors outline-none focus-visible:ring-[3px]"
                            >
                                {place && (
                                    <AudioLines
                                        aria-hidden
                                        className="text-destructive size-4 print:hidden"
                                    />
                                )}
                                {word}
                            </button>
                        );
                    })}
                </section>
            )}
            {codes.map((code) => (
                <Card key={code} className="gap-6 px-6">
                    {codes.length > 1 && (
                        <h3 className="font-heading text-xl font-extrabold">
                            {text.part(code, false)}
                        </h3>
                    )}
                    <ol className="grid gap-7">
                        {answers
                            .filter(({ partCode }) => partCode === code)
                            .map((answer) => (
                                <Turn key={answer.turn} answer={answer} />
                            ))}
                    </ol>
                </Card>
            ))}
            <Recordings session={session} />
        </>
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
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile
                icon={MessageCircleMore}
                color="bg-info-soft text-info"
                text={t('words')}
                value={words}
            />
            <Tile
                icon={Gauge}
                color="bg-success-soft text-success"
                text={t('pace')}
                value={wordsPerMinute}
                help={t('paceText')}
            />
            <Tile
                icon={Hourglass}
                color="bg-warning-soft text-warning"
                text={t('pauses')}
                value={longPauses}
                help={t('pausesText')}
            />
            <Tile
                icon={AudioLines}
                color="bg-brand-soft text-brand-text"
                text={t('fillers')}
                value={fillers}
            />
        </dl>
    );
}

function Tile({
    icon: Icon,
    color,
    text,
    value,
    help,
}: {
    icon: LucideIcon;
    color: string;
    text: string;
    value: number;
    help?: string;
}) {
    return (
        <div
            className={cn(
                'grid grid-cols-[auto_1fr] items-center gap-x-3 rounded-3xl px-4 py-4',
                color,
            )}
        >
            <span className="bg-card row-span-2 grid size-11 place-items-center rounded-2xl shadow-xs">
                <Icon aria-hidden className="size-5" />
            </span>
            <dt className="text-foreground/75 order-last flex items-center gap-0.5 text-sm font-bold">
                {text}
                {help && <HelpTip about={text}>{help}</HelpTip>}
            </dt>
            <dd className="font-heading text-foreground text-2xl leading-none font-extrabold tabular-nums">
                {value}
            </dd>
        </div>
    );
}

function Turn({ answer }: { answer: Answer }) {
    const t = useTranslations('speaking.result');
    const player = usePlayer();
    const { question, phrases, recordingUrl, seconds } = answer;
    const tokens = phrases ? tokensOf(phrases) : [];
    const now = recordingUrl && player.url === recordingUrl ? player.at : -1;
    return (
        <li className="grid gap-3">
            <p lang="en" className="text-muted-foreground font-bold">
                <span className="sr-only">{t('examiner')}: </span>
                {question}
            </p>
            <p className="text-lg leading-[1.9] font-semibold">
                <span className="sr-only">{t('you')}: </span>
                {phrases === null ? (
                    <em className="text-muted-foreground">{t('unheard')}</em>
                ) : !tokens.length ? (
                    <em className="text-muted-foreground">{t('silence')}</em>
                ) : (
                    <span lang="en">
                        {tokens.map((token, i) =>
                            token.kind === 'word' ? (
                                <span key={i}>
                                    <Word
                                        token={token}
                                        on={
                                            now >= token.at &&
                                            now < token.at + token.length
                                        }
                                        onPlay={
                                            recordingUrl
                                                ? () =>
                                                      player.play(
                                                          recordingUrl,
                                                          token.at,
                                                      )
                                                : undefined
                                        }
                                    />{' '}
                                </span>
                            ) : (
                                <span
                                    key={i}
                                    className="bg-warning-soft text-warning mr-1.5 inline-block rounded-full px-2.5 text-sm leading-6 font-bold"
                                >
                                    {token.kind === 'pause'
                                        ? t('pause', { seconds: token.seconds })
                                        : token.text}
                                </span>
                            ),
                        )}
                    </span>
                )}
            </p>
            {recordingUrl && (
                <Clip url={recordingUrl} seconds={seconds} label={question} />
            )}
        </li>
    );
}

/** A word plays the recording from its place. Only a mouse needs that: the player has a slider. */
function Word({
    token,
    on,
    onPlay,
}: {
    token: Extract<ReturnType<typeof tokensOf>[number], { kind: 'word' }>;
    on: boolean;
    onPlay?: () => void;
}) {
    const t = useTranslations('speaking.result');
    const className = cn(
        'rounded-md transition-colors',
        onPlay && 'cursor-pointer hover:bg-accent',
        on && 'bg-skill-speaking-soft text-skill-speaking',
        token.weak &&
            'decoration-destructive underline decoration-wavy decoration-2 underline-offset-4',
    );
    if (token.weak)
        return (
            <mark
                title={t('accuracy', { score: Math.round(token.accuracy!) })}
                onClick={onPlay}
                className={cn('bg-transparent text-inherit', className)}
            >
                {token.text}
            </mark>
        );
    return (
        <span onClick={onPlay} className={className}>
            {token.text}
        </span>
    );
}

function Phrases({
    session,
    phrases,
}: {
    session: Session;
    phrases: Feedback['phrases'];
}) {
    const t = useTranslations('speaking.result');
    const card = ({ phrase, meaning }: Feedback['phrases'][number]) => ({
        term: phrase,
        meaningVi: meaning,
    });
    const title = t('deckTitle', {
        topic: topicOf(session.testTitle ?? ''),
    }).slice(0, 200);
    return (
        <Card className="gap-4 px-6">
            <ul className="divide-y">
                {phrases.map((item) => (
                    <li
                        key={item.phrase}
                        className="flex items-center gap-4 py-3.5 first:pt-0"
                    >
                        <div className="min-w-0 flex-1">
                            <p lang="en" className="text-lg font-extrabold">
                                {item.phrase}
                            </p>
                            <p className="text-muted-foreground font-medium">
                                {item.meaning}
                            </p>
                        </div>
                        <div className="print:hidden">
                            <SaveCards
                                icon
                                items={[card(item)]}
                                newTitle={title}
                            >
                                {t('saveOne', { phrase: item.phrase })}
                            </SaveCards>
                        </div>
                    </li>
                ))}
            </ul>
            <div className="ml-auto print:hidden">
                <SaveCards items={phrases.map(card)} newTitle={title}>
                    {t('saveAll', { count: phrases.length })}
                </SaveCards>
            </div>
        </Card>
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
        <div className="flex flex-wrap items-center justify-between gap-3 px-2 print:hidden">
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
