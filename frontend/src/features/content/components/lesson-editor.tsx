'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AudioPlayer } from '@/components/exam/audio-player';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { useReading } from '@/components/reading';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { MorphButton } from '@/components/ui/morph-button';
import { Textarea } from '@/components/ui/textarea';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useOpen } from '@/lib/control/use-pulse';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    archiveLesson,
    draftTranscript,
    publishLesson,
    updateLesson,
    type Lesson,
} from '../api/lessons';
import { useLesson, useLessonAction } from '../hooks/use-lessons';
import { lessonSchema, type LessonForm } from '../schemas/lesson';
import { longSentences, maxWords } from '../utils/long-sentences';
import { LessonFields } from './lesson-fields';
import { LessonBadges } from './lesson-labels';

const toForm = (lesson: Lesson): LessonForm => ({
    title: lesson.title,
    topic: lesson.topic,
    level: lesson.level,
    sourceName: lesson.sourceName,
    sourceUrl: lesson.sourceUrl,
    burnedInCaptions: lesson.burnedInCaptions,
    transcript: lesson.transcript,
});

/** One lesson: its recording next to the transcript, then publishing it or taking it down. */
export function LessonEditor({ id }: { id: string }) {
    const t = useTranslations('content.lessons');
    const query = useLesson(id);
    const within = useReading();
    const back = within?.back ?? { href: '/admin/lessons', text: t('title') };
    return (
        <OpenPage query={query} back={back}>
            {(lesson) => {
                const drafting = lesson.transcriptStatus === 'DRAFTING';
                return (
                    <Workspace
                        title={lesson.title}
                        back={back}
                        actions={<LessonBadges lesson={lesson} />}
                    >
                        {within?.bar}
                        <div className="grid items-start gap-5 lg:grid-cols-2">
                            {/* shortcut: the player measures the window, not this column, so its slider
                                gets the row it has on a phone from here. Give AudioPlayer a narrow
                                layout when a second page needs it. */}
                            <div className="min-w-0 lg:sticky lg:top-6 [&>[role=group]>:nth-child(3)]:order-2 [&>[role=group]>:nth-child(3)]:basis-[calc(100%-4rem)] [&>[role=group]>:nth-child(4)]:order-3">
                                <AudioPlayer
                                    kind={lesson.mediaKind}
                                    poster={lesson.posterUrl ?? undefined}
                                    url={lesson.mediaUrl}
                                    label={t('recording')}
                                    renew={() => query.refetch()}
                                />
                            </div>
                            <Details
                                // The machine replaces the text, so the form starts again from it.
                                // Another link to the recording must not: somebody may be typing.
                                key={String(drafting)}
                                lesson={lesson}
                                drafting={drafting}
                            />
                        </div>
                    </Workspace>
                );
            }}
        </OpenPage>
    );
}

type Question = 'draft' | 'publish' | 'archive';

function Details({ lesson, drafting }: { lesson: Lesson; drafting: boolean }) {
    const t = useTranslations('content.lessons');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const mayPublish =
        useAccount().session.permissions.includes('content:publish');
    const [question, ask] = useState<Question | null>(null);
    const lastUsed = useRef<HTMLElement | null>(null);
    const page = useRef<HTMLFormElement>(null);
    const form = useForm<LessonForm>({
        resolver: zodResolver(lessonSchema),
        defaultValues: toForm(lesson),
    });
    const { isDirty } = form.formState;
    // Of the text in the form, which is older than the lesson after somebody else's edit.
    const [shown, setShown] = useState(lesson.reviewRevision);
    if (!isDirty && shown !== lesson.reviewRevision)
        setShown(lesson.reviewRevision);
    useReading(shown);
    const showStored = useEffectEvent(() => form.reset(toForm(lesson)));
    useEffect(() => showStored(), [shown]);
    const published = lesson.status === 'PUBLISHED';
    const locked = drafting || published;
    const drafts = useOpen('TRANSCRIPT_DRAFT');
    const tooLong = longSentences(
        useWatch({ control: form.control, name: 'transcript' }),
    );

    /** What is typed goes first, or the next step would work with the old text. */
    async function saveFirst() {
        if (!form.formState.isDirty) return shown;
        const saved = await save.mutateAsync(
            lessonSchema.parse(form.getValues()),
        );
        form.reset(toForm(saved));
        return saved.reviewRevision;
    }
    const save = useLessonAction((details: LessonForm) =>
        updateLesson(lesson.id, details),
    );
    const act = useLessonAction(async (action: Question) => {
        if (action === 'archive') return archiveLesson(lesson.id);
        const revision = await saveFirst();
        return action === 'draft'
            ? draftTranscript(lesson.id)
            : publishLesson(lesson.id, revision);
    });
    const said = (name: 'saved' | 'published' | 'archived') =>
        gooeyToast.success(t(`toast.${name}.title`), t(`toast.${name}.text`));
    const busy = save.isPending || act.isPending;

    /** To what was used last, or to the form when that is gone or has nothing left to do. */
    function goBack() {
        const last = lastUsed.current;
        const usable = last?.isConnected && !last.matches(':disabled');
        (usable ? last : page.current)?.focus({ preventScroll: true });
    }
    // Everything is disabled while it saves, and a disabled field loses the focus.
    useEffect(() => {
        if (busy) return;
        if (
            lastUsed.current &&
            document.activeElement?.matches('body, :disabled')
        )
            goBack();
    }, [busy, isDirty]);

    function open(next: Question) {
        act.reset();
        save.reset();
        ask(next);
    }
    function run(action: Question) {
        if (busy) return;
        act.mutate(action, {
            onSuccess: () => {
                ask(null);
                if (action !== 'draft')
                    said(action === 'publish' ? 'published' : 'archived');
            },
        });
    }
    /** Fields that cannot be saved are shown before anything else is asked. */
    const checked = (next: () => void) => async () => {
        if (await form.trigger(undefined, { shouldFocus: true })) next();
    };

    useEffect(() => {
        if (!isDirty) return;
        const hold = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', hold);
        return () => window.removeEventListener('beforeunload', hold);
    }, [isDirty]);

    const long = tooLong.length > 0 && (
        <Alert className="bg-warning-soft border-transparent">
            <AlertDescription className="text-foreground">
                {t('tooLong', { max: maxWords })}
                <ul className="list-disc pl-5">
                    {tooLong.map(({ start, words }) => (
                        <li key={start} className="break-words">
                            {t('longSentence', { start, words })}
                        </li>
                    ))}
                </ul>
            </AlertDescription>
        </Alert>
    );

    return (
        <Form {...form}>
            <form
                ref={page}
                tabIndex={-1}
                noValidate
                data-unsaved={isDirty || undefined}
                onFocusCapture={({ target }) => {
                    lastUsed.current = target;
                }}
                className="grid min-w-0 gap-5 outline-none"
                onSubmit={form.handleSubmit((details) => {
                    if (busy || locked) return;
                    act.reset();
                    save.mutate(details, {
                        onSuccess: (saved) => {
                            form.reset(toForm(saved));
                            said('saved');
                        },
                    });
                })}
            >
                <div role="status" className="empty:hidden">
                    {(drafting || published) && (
                        <p className="bg-info-soft rounded-2xl px-4 py-3 font-semibold">
                            {t(drafting ? 'drafting' : 'locked')}
                        </p>
                    )}
                    {lesson.transcriptStatus === 'FAILED' && (
                        <p className="bg-destructive-soft rounded-2xl px-4 py-3 font-semibold">
                            {t('failed')}
                        </p>
                    )}
                </div>
                <Card className="gap-4 px-5 md:px-6">
                    <fieldset
                        disabled={locked || busy}
                        className="grid min-w-0 gap-4"
                    >
                        <FormField
                            control={form.control}
                            name="transcript"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>
                                        {t('field.transcript')}
                                    </FormLabel>
                                    <FormControl>
                                        <Textarea
                                            {...field}
                                            lang="en"
                                            maxLength={20_000}
                                            className="max-h-[60dvh] min-h-60"
                                        />
                                    </FormControl>
                                    <p className="text-muted-foreground text-sm font-semibold">
                                        {t('transcriptHint')}
                                    </p>
                                </FormItem>
                            )}
                        />
                        {long}
                        {!locked && drafts && (
                            <MorphButton
                                type="button"
                                variant="outline"
                                className="justify-self-start"
                                phase={
                                    act.isPending && act.variables === 'draft'
                                        ? 'busy'
                                        : 'idle'
                                }
                                busyLabel={t('asking')}
                                onClick={checked(() =>
                                    form.getValues('transcript').trim()
                                        ? open('draft')
                                        : run('draft'),
                                )}
                            >
                                {t('draft')}
                            </MorphButton>
                        )}
                    </fieldset>
                </Card>
                <Card className="gap-4 px-5 md:px-6">
                    <fieldset
                        disabled={locked || busy}
                        className="grid min-w-0 gap-5"
                    >
                        <legend className="sr-only">{t('details')}</legend>
                        <LessonFields video={lesson.mediaKind === 'VIDEO'} />
                    </fieldset>
                </Card>
                {!question && (
                    <FormError>
                        {(save.error ?? act.error) &&
                            message(save.error ?? act.error)}
                    </FormError>
                )}
                <div className="flex flex-wrap justify-end gap-3">
                    {!locked && (
                        <MorphButton
                            type="submit"
                            variant={mayPublish ? 'outline' : 'default'}
                            disabled={!isDirty}
                            phase={save.isPending ? 'busy' : 'idle'}
                            busyLabel={t('saving')}
                        >
                            {t('save')}
                        </MorphButton>
                    )}
                    {mayPublish && !locked && (
                        <Button
                            type="button"
                            onClick={checked(() => open('publish'))}
                        >
                            {t('publish')}
                        </Button>
                    )}
                    {mayPublish && published && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => open('archive')}
                        >
                            {t('archive')}
                        </Button>
                    )}
                </div>
            </form>
            <AlertDialog
                open={!!question}
                onOpenChange={(open) => !open && !act.isPending && ask(null)}
            >
                {question && (
                    <AlertDialogContent
                        onCloseAutoFocus={(event) => {
                            event.preventDefault();
                            goBack();
                        }}
                    >
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t(`ask.${question}.title`)}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t(`ask.${question}.text`)}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        {question === 'publish' && (
                            <>
                                <p className="bg-warning-soft rounded-2xl px-4 py-3 font-semibold">
                                    {t(
                                        lesson.publishedAt
                                            ? 'resultsAgain'
                                            : 'resultsLater',
                                    )}
                                </p>
                                {long}
                            </>
                        )}
                        <FormError>{act.error && message(act.error)}</FormError>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={act.isPending}>
                                {content('cancel')}
                            </AlertDialogCancel>
                            <MorphButton
                                variant={
                                    question === 'archive'
                                        ? 'destructive'
                                        : 'default'
                                }
                                phase={act.isPending ? 'busy' : 'idle'}
                                busyLabel={t(`ask.${question}.busy`)}
                                onClick={() => run(question)}
                            >
                                {t(question)}
                            </MorphButton>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                )}
            </AlertDialog>
        </Form>
    );
}
