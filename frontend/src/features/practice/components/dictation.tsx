'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useRef, useState } from 'react';
import { AudioPlayer } from '@/components/exam/audio-player';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { StatusScreen } from '@/components/status-screen';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type {
    DictationCheck,
    DictationDetail,
    DictationWord,
} from '../api/dictations';
import { useTest } from '../hooks/use-attempts';
import {
    useCheck,
    useClip,
    useClipName,
    useClips,
} from '../hooks/use-dictations';

type Ids = { testId: string; clipId: string };

/** One clip, written down sentence by sentence. */
export function Dictation({ testId, clipId }: Ids) {
    const t = useTranslations('practice.dictation');
    const message = useErrorMessage();
    const clip = useClip(testId, clipId);
    const { data, error } = clip;
    if (!data && error instanceof ApiError && error.code === 'TEST_NOT_OPEN')
        return (
            <StatusScreen
                mood="sad"
                title={t('closedTitle')}
                text={message(error)}
            >
                <Button asChild>
                    <Link href="/dictation">{t('back')}</Link>
                </Button>
            </StatusScreen>
        );
    return (
        <OpenPage
            bare
            query={clip}
            back={{ href: '/dictation', text: t('back') }}
        >
            {(detail) => (
                <Writing
                    testId={testId}
                    clipId={clipId}
                    clip={detail}
                    renew={() => clip.refetch()}
                />
            )}
        </OpenPage>
    );
}

function Writing({
    testId,
    clipId,
    clip: { audioUrls, partCode, tried, wordCounts },
    renew,
}: Ids & { clip: DictationDetail; renew: () => unknown }) {
    const t = useTranslations('practice.dictation');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const examText = useExamText();
    const clipName = useClipName();
    const { data: test } = useTest(testId);
    const { data: clips } = useClips(testId);
    const check = useCheck(testId, clipId);

    // Checks of this visit win over a clip that was asked for again meanwhile.
    const [checks, setChecks] = useState<Record<number, DictationCheck>>({});
    /** What is being typed, by sentence. A sentence with a result has one while it is done again. */
    const [drafts, setDrafts] = useState<Record<number, string | undefined>>(
        {},
    );
    const results = wordCounts.map(
        (_, i) => checks[i] ?? tried.find((one) => one.index === i),
    );
    const total = results.length;
    const done = results.filter(Boolean).length;
    const [index, setIndex] = useState(() =>
        Math.max(
            0,
            results.findIndex((result) => !result),
        ),
    );
    const [asking, setAsking] = useState(false);

    const result = results[index];
    const draft = drafts[index];
    const editing = !result || draft !== undefined;
    const text = draft ?? '';

    const box = useRef<HTMLTextAreaElement>(null);
    const onward = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
    const shown = useRef(`${index} ${editing}`);
    useEffect(() => {
        const now = `${index} ${editing}`;
        // Not when the page opens: on a phone the keyboard would cover it.
        if (shown.current === now) return;
        shown.current = now;
        if (editing) {
            box.current?.focus();
            // Doing it again: typing replaces the old text, the arrows keep it.
            box.current?.select();
        } else onward.current?.focus();
    }, [index, editing]);

    const type = (value?: string) =>
        setDrafts((all) => ({ ...all, [index]: value }));
    function go(next: number) {
        check.reset();
        setIndex(next);
    }
    function send(answer: string) {
        if (check.isPending) return;
        check.mutate(
            { index, text: answer },
            {
                onSuccess: (checked) => {
                    setChecks((all) => ({ ...all, [index]: checked }));
                    type(undefined);
                },
            },
        );
    }
    const submit = () => {
        // Blank text means giving up, which is asked about first.
        if (text.trim()) send(text);
    };

    const own = clips?.find(({ id }) => id === clipId);
    // The address still holds the filters of the list this was opened from.
    const filters = new URLSearchParams(useSearchParams());
    filters.set('test', testId);
    const list = `/dictation?${filters}`;
    const sum = (of: 'correctWords' | 'totalWords') =>
        results.reduce((words, one) => words + (one?.[of] ?? 0), 0);

    return (
        <div className="flex min-h-dvh flex-col">
            <header className="bg-card flex items-center gap-2 border-b px-2 py-2 md:gap-4 md:px-4">
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-brand-text"
                    asChild
                >
                    <Link href={list} aria-label={t('back')}>
                        <ArrowLeft aria-hidden="true" className="size-5" />
                    </Link>
                </Button>
                <div className="min-w-0 flex-1">
                    <h1 className="truncate font-sans text-base font-extrabold">
                        {test?.title ?? t('title')}
                    </h1>
                    <p className="text-muted-foreground truncate text-sm font-semibold">
                        <span className="max-sm:hidden">{t('title')} · </span>
                        {own && clips
                            ? clipName(own, clips)
                            : examText.part(partCode, false)}
                    </p>
                </div>
                <div className="grid shrink-0 items-center gap-x-4 gap-y-1 pr-2 md:grid-flow-col">
                    <p
                        aria-live="polite"
                        className="text-muted-foreground text-sm font-semibold tabular-nums"
                    >
                        {t('sentenceOf', { number: index + 1, total })}
                    </p>
                    <Progress
                        value={(done / total) * 100}
                        aria-label={t('triedOf', { done, total })}
                        className="md:w-40"
                    />
                </div>
            </header>
            <main className="mx-auto grid w-full max-w-3xl content-start gap-5 px-4 py-5 md:px-8 md:py-8">
                <div
                    className={cn(
                        'bg-background -my-2 grid gap-2 py-2',
                        // Two of them would leave a phone no room for the sentence.
                        audioUrls.length === 1 && 'sticky top-0 z-10',
                    )}
                >
                    {audioUrls.map((url, i) => (
                        <AudioPlayer
                            // By place: a new link to the same recording goes on where it was.
                            key={i}
                            url={url}
                            label={t('audio', { number: i + 1 })}
                            renew={renew}
                        />
                    ))}
                </div>
                {done === total && (
                    <p className="bg-success-soft enter flex flex-wrap justify-between gap-x-4 rounded-2xl px-4 py-3 font-bold">
                        <span>{t('allDone')}</span>
                        <span className="text-success tabular-nums">
                            {t('score', {
                                correct: sum('correctWords'),
                                total: sum('totalWords'),
                            })}
                        </span>
                    </p>
                )}
                <Card className="gap-4 px-4 py-5 md:px-7 md:py-6">
                    <div className="flex items-baseline justify-between gap-3">
                        <h2 id="sentence" className="text-2xl">
                            {t('sentence', { number: index + 1 })}
                        </h2>
                        <p
                            id="words"
                            className="text-muted-foreground text-sm font-semibold"
                        >
                            {t('words', { count: wordCounts[index] })}
                        </p>
                    </div>
                    {(editing || result.typed) && (
                        <Textarea
                            ref={box}
                            lang="en"
                            aria-labelledby="sentence"
                            aria-describedby="words"
                            placeholder={t('placeholder')}
                            // The browser must not correct what was heard.
                            spellCheck={false}
                            autoCorrect="off"
                            autoCapitalize="off"
                            autoComplete="off"
                            maxLength={2000}
                            enterKeyHint="done"
                            readOnly={!editing || check.isPending}
                            value={editing ? text : result.typed}
                            onChange={({ target }) => type(target.value)}
                            onKeyDown={(event) => {
                                // Vietnamese input methods use Enter themselves.
                                if (
                                    event.key !== 'Enter' ||
                                    event.nativeEvent.isComposing
                                )
                                    return;
                                event.preventDefault();
                                if (editing) submit();
                            }}
                            className="read-only:bg-muted resize-none text-lg md:text-lg"
                        />
                    )}
                    {!editing && <Words words={result.words} />}
                    <div
                        className={cn(
                            'flex flex-wrap items-center gap-x-4 gap-y-2',
                            // Always there, so a screen reader hears the score when it comes.
                            editing && 'sr-only',
                        )}
                    >
                        <div role="status">
                            {!editing && (
                                <span
                                    className={cn(
                                        'rounded-full px-3 py-1 text-sm font-extrabold',
                                        result.correctWords
                                            ? 'bg-success-soft text-success'
                                            : 'bg-muted',
                                    )}
                                >
                                    {t(result.typed ? 'score' : 'revealed', {
                                        correct: result.correctWords,
                                        total: result.totalWords,
                                    })}
                                </span>
                            )}
                        </div>
                        {!editing && <Legend words={result.words} />}
                    </div>
                    <FormError>{check.error && message(check.error)}</FormError>
                    <div className="flex flex-wrap items-center gap-3">
                        {index > 0 && (
                            <Button
                                variant="ghost"
                                disabled={check.isPending}
                                onClick={() => go(index - 1)}
                                className="text-brand-text -ml-2 px-3"
                            >
                                {t('previous')}
                            </Button>
                        )}
                        <div className="ml-auto flex flex-wrap justify-end gap-3">
                            {editing ? (
                                <>
                                    <Button
                                        variant="outline"
                                        disabled={check.isPending}
                                        onClick={() => {
                                            check.reset();
                                            // Giving up now would wipe the earlier try.
                                            if (result) type(undefined);
                                            else setAsking(true);
                                        }}
                                    >
                                        {result
                                            ? content('cancel')
                                            : t('reveal')}
                                    </Button>
                                    <MorphButton
                                        phase={
                                            check.isPending ? 'busy' : 'idle'
                                        }
                                        busyLabel={t('checking')}
                                        disabled={
                                            !text.trim() && !check.isPending
                                        }
                                        onClick={submit}
                                    >
                                        {t('check')}
                                    </MorphButton>
                                </>
                            ) : (
                                <>
                                    <Button
                                        variant="outline"
                                        onClick={() => type(result.typed)}
                                    >
                                        {t('redo')}
                                    </Button>
                                    {index + 1 < total ? (
                                        <Button
                                            ref={onward}
                                            onClick={() => go(index + 1)}
                                        >
                                            {t('next')}
                                        </Button>
                                    ) : (
                                        <Button asChild>
                                            <Link ref={onward} href={list}>
                                                {t('others')}
                                            </Link>
                                        </Button>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </Card>
            </main>
            <AlertDialog open={asking} onOpenChange={setAsking}>
                <AlertDialogContent
                    onCloseAutoFocus={(event) => {
                        // The button that opened it may be gone by now.
                        event.preventDefault();
                        (onward.current ?? box.current)?.focus();
                    }}
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('revealTitle')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('revealText')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {content('cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction onClick={() => send('')}>
                            {t('revealConfirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

const struck = 'text-destructive font-bold decoration-2';
const marked =
    'bg-warning-soft text-warning rounded-md px-1 font-extrabold no-underline';

/** What was typed next to what was said: struck out, highlighted, and named for screen readers. */
function Words({ words }: { words: DictationWord[] }) {
    const t = useTranslations('practice.dictation');
    const typed = (label: 'wrong' | 'extra', word: string | null) => (
        <del className={struck}>
            <span className="sr-only">{t(label)} </span>
            <span lang="en">{word}</span>
        </del>
    );
    const said = (label: 'expected' | 'missing', word: string | null) => (
        <ins className={marked}>
            <span className="sr-only">{t(label)} </span>
            <span lang="en">{word}</span>
        </ins>
    );
    return (
        <p className="text-lg leading-loose font-semibold break-words">
            {words.map(({ status, expected, typed: heard }, i) => (
                <Fragment key={i}>
                    {status === 'CORRECT' && <span lang="en">{expected}</span>}
                    {status === 'WRONG' && (
                        <>
                            {typed('wrong', heard)} {said('expected', expected)}
                        </>
                    )}
                    {status === 'MISSING' && said('missing', expected)}
                    {status === 'EXTRA' && typed('extra', heard)}{' '}
                </Fragment>
            ))}
        </p>
    );
}

/** Only the marks that are on screen. */
function Legend({ words }: { words: DictationWord[] }) {
    const t = useTranslations('practice.dictation');
    const has = (...statuses: DictationWord['status'][]) =>
        words.some(({ status }) => statuses.includes(status));
    if (!has('WRONG', 'MISSING', 'EXTRA')) return null;
    return (
        <p
            aria-hidden
            className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold"
        >
            {has('WRONG', 'EXTRA') && (
                <span>
                    <span className={cn(struck, 'line-through')}>
                        {t('legendStruck')}
                    </span>
                    : {t('legendStruckText')}
                </span>
            )}
            {has('WRONG', 'MISSING') && (
                <span>
                    <span className={marked}>{t('legendMarked')}</span>:{' '}
                    {t('legendMarkedText')}
                </span>
            )}
        </p>
    );
}
