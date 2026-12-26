'use client';

import { Peek } from '@doan-labs/peek';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    useEffect,
    useEffectEvent,
    useId,
    useState,
    type ReactNode,
} from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Thumbnail } from '@/components/covers/drawing';
import { TestCover } from '@/components/covers/test-cover';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useKeys } from '@/lib/hooks/use-keys';
import {
    archiveTest,
    getPrevious,
    getReviews,
    getTest,
    publishTest,
    requestChanges,
    reviseTest,
} from '../api/tests';
import { testsKey, useTestAction } from '../hooks/use-tests';
import { useToast } from '../hooks/use-toast';
import { ReviewHistory } from './review-history';
import { SubmittedSource } from './submitted-source';
import { StatusBadge, useTestText } from './test-labels';
import { ComparedTest } from './test-changes';
import { spotOf, TestView } from './test-view';

/**
 * The test and the submission it belongs to. The history is read first: a version submitted in
 * between makes publishing fail, never publish something nobody read. Nothing reads again by itself.
 */
function useReviewedTest(id: string) {
    const queries = useQueryClient();
    const queryKey = [testsKey, 'admin', id];
    async function read() {
        const reviews = await getReviews('admin', id);
        const test = await getTest('admin', id);
        // Nothing to compare once somebody has decided.
        const previous =
            test.status === 'IN_REVIEW' ? await getPrevious(id) : null;
        const submissionId = reviews.findLast(
            ({ action }) => action === 'SUBMIT',
        )?.id;
        return { test, reviews, previous, submissionId };
    }
    const query = useQuery({
        queryKey,
        queryFn: read,
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    /** Reads both again. True when the author has submitted another version since. */
    async function reload() {
        const next = await read();
        queries.setQueryData(queryKey, next);
        return next.submissionId !== query.data?.submissionId;
    }
    return { query, reload };
}

/** Where a test is read from when that is not the queue. Turns the keys P and R on. */
export type Reading = {
    back: { href: string; text: string };
    /** Where to go once this test is decided. */
    onward: string;
    /** On top of the test. */
    bar: ReactNode;
    /** The version that waits is on screen. */
    onRead: (submissionId: string) => void;
};

/** Reads one submitted test and decides about it. */
export function TestReview({ id, within }: { id: string; within?: Reading }) {
    const t = useTranslations('content');
    const text = useTestText();
    const router = useRouter();
    const toast = useToast();
    const message = useErrorMessage();
    const errors = useTranslations('errors');
    const { session } = useAccount();
    const { query, reload } = useReviewedTest(id);
    const [changed, setChanged] = useState(false);
    const [withdrawn, setWithdrawn] = useState(false);
    const question = useSearchParams().get('question');
    // No useTestAction: it would read this test again, which is gone once it is sent back.
    const publish = useMutation({
        mutationFn: (submissionId: string) => publishTest(id, submissionId),
    });
    const revise = useTestAction(() => reviseTest('admin', id));
    const may = (permission: string) =>
        session.permissions.includes(permission);
    const back = within?.back ?? {
        href: '/admin/tests',
        text: t('review.title'),
    };
    const onward = within?.onward ?? back.href;
    const waits =
        query.data?.test.status === 'IN_REVIEW'
            ? query.data.submissionId
            : undefined;
    const onRead = useEffectEvent((shown: string) => within?.onRead(shown));
    useEffect(() => {
        if (waits) onRead(waits);
    }, [waits]);

    async function refresh() {
        try {
            if (await reload()) setChanged(true);
        } catch (error) {
            // Back to a draft or gone: the page says so.
            if (error instanceof ApiError && error.status === 404)
                void query.refetch();
            else toast.error(error);
        }
    }

    /** True when the page itself says what happened, so no message is needed next to the button. */
    function refused(error: unknown) {
        if (!(error instanceof ApiError)) return false;
        if (error.code === 'TEST_WITHDRAWN') {
            setWithdrawn(true);
            return true;
        }
        // Somebody decided or submitted meanwhile.
        if ([404, 409].includes(error.status!)) void refresh();
        return error.code === 'SUBMISSION_OUTDATED';
    }

    const decide = (submissionId: string) =>
        publish.mutate(submissionId, {
            onSuccess: () => {
                toast.success('published');
                router.push(onward);
            },
            onError: (error) => {
                if (refused(error)) publish.reset();
            },
        });

    if (withdrawn)
        return (
            <Workspace title={query.data?.test.title ?? ''} back={back}>
                <Card
                    role="alert"
                    className="enter items-center gap-4 px-6 py-14 text-center"
                >
                    <h2 className="text-2xl">{t('review.withdrawn')}</h2>
                    <p className="text-muted-foreground max-w-[52ch] text-pretty">
                        {t('review.withdrawnText')}
                    </p>
                    <Button asChild>
                        <Link href={back.href}>{t('review.toQueue')}</Link>
                    </Button>
                </Card>
            </Workspace>
        );
    return (
        <OpenPage query={query} back={back}>
            {({ test, reviews, previous, submissionId }) => {
                const waiting = test.status === 'IN_REVIEW';
                const own = test.createdBy === session.id;
                // Only administrators have this permission, and only they decide about their own.
                const mayDecide = !own || may('user:manage');
                const submitted = reviews.filter(
                    ({ action }) => action === 'SUBMIT',
                );
                const last = submitted.at(-1);
                return (
                    <Workspace
                        title={test.title}
                        description={text.about(test)}
                        back={back}
                        cover={
                            <Thumbnail>
                                <TestCover
                                    test={{
                                        ...test,
                                        coverUrl: test.sections
                                            .flatMap(({ media }) => media)
                                            .find(
                                                ({ kind }) => kind === 'COVER',
                                            )?.url,
                                        skills: [
                                            ...new Set(
                                                test.sections.map(
                                                    ({ skill }) => skill,
                                                ),
                                            ),
                                        ],
                                    }}
                                />
                            </Thumbnail>
                        }
                        actions={<StatusBadge status={test.status} />}
                    >
                        {changed && (
                            <Alert className="bg-warning-soft border-transparent">
                                <AlertDescription className="text-foreground">
                                    {t('review.changed')}
                                </AlertDescription>
                            </Alert>
                        )}
                        {within?.bar}
                        {waiting && <SubmittedSource testId={id} />}
                        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
                            {previous ? (
                                <ComparedTest
                                    // A newer submission starts from its own changes.
                                    key={submissionId}
                                    test={test}
                                    previous={previous}
                                    reviews={reviews}
                                    renew={() => void refresh()}
                                />
                            ) : (
                                <ReportedTest
                                    key={question}
                                    question={question}
                                    test={test}
                                    renew={() => void refresh()}
                                />
                            )}
                            <Card className="gap-5 px-5 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
                                <div className="flex min-w-0 items-center gap-3">
                                    <Peek
                                        name={test.createdBy}
                                        size={36}
                                        square={false}
                                        title={false}
                                        className="shrink-0"
                                    />
                                    <div className="min-w-0">
                                        <p className="font-extrabold break-words">
                                            {test.createdByName ??
                                                t('unknownUser')}
                                        </p>
                                        {last && (
                                            <p className="text-muted-foreground text-sm font-semibold">
                                                {t('review.submission', {
                                                    count: submitted.length,
                                                    date: text.date(
                                                        last.createdAt,
                                                    ),
                                                    time: text.time(
                                                        last.createdAt,
                                                    ),
                                                })}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                {waiting && !mayDecide && (
                                    <p className="bg-info-soft rounded-2xl px-4 py-3 font-semibold">
                                        {errors('OWN_TEST')}
                                    </p>
                                )}
                                {waiting && mayDecide && (
                                    <div className="grid gap-2.5">
                                        <FormError>
                                            {publish.error &&
                                                message(publish.error)}
                                        </FormError>
                                        {may('content:publish') && (
                                            <MorphButton
                                                phase={
                                                    publish.isPending
                                                        ? 'busy'
                                                        : 'idle'
                                                }
                                                busyLabel={t(
                                                    'review.publishing',
                                                )}
                                                onClick={() =>
                                                    decide(submissionId!)
                                                }
                                            >
                                                <Check />
                                                {t('review.publish')}
                                            </MorphButton>
                                        )}
                                        {within && may('content:publish') && (
                                            <PublishKey
                                                busy={publish.isPending}
                                                publish={() =>
                                                    decide(submissionId!)
                                                }
                                            />
                                        )}
                                        {!own && (
                                            <Decide
                                                action="return"
                                                hotkey={within && 'r'}
                                                onward={onward}
                                                send={(note) =>
                                                    requestChanges(
                                                        id,
                                                        submissionId!,
                                                        note,
                                                    )
                                                }
                                                refused={refused}
                                            />
                                        )}
                                        {may('content:publish') && (
                                            <p className="text-muted-foreground text-sm font-semibold">
                                                {t('review.publishHint')}
                                            </p>
                                        )}
                                    </div>
                                )}
                                {test.status === 'PUBLISHED' && (
                                    <div className="grid gap-2.5">
                                        <MorphButton
                                            variant="outline"
                                            phase={
                                                revise.isPending
                                                    ? 'busy'
                                                    : 'idle'
                                            }
                                            busyLabel={t('new.creating')}
                                            onClick={() =>
                                                revise.mutate(undefined, {
                                                    onSuccess: (next) =>
                                                        router.push(
                                                            `/my/tests/${next.id}`,
                                                        ),
                                                    onError: toast.error,
                                                })
                                            }
                                        >
                                            <Copy />
                                            {t('revise')}
                                        </MorphButton>
                                        {may('content:publish') && (
                                            <Decide
                                                action="archive"
                                                onward={onward}
                                                send={(note) =>
                                                    archiveTest(id, note)
                                                }
                                            />
                                        )}
                                    </div>
                                )}
                                <Separator />
                                <ReviewHistory reviews={reviews} />
                            </Card>
                        </div>
                    </Workspace>
                );
            }}
        </OpenPage>
    );
}

/** Begins at the question a learner reported. New links to the files do not go there again. */
function ReportedTest({
    question,
    ...view
}: { question: string | null } & Parameters<typeof TestView>[0]) {
    const [start] = useState(() =>
        question ? spotOf(view.test, question) : undefined,
    );
    return <TestView {...view} start={start} />;
}

/** P asks first: one key must not put a test in front of all learners. */
function PublishKey({ busy, publish }: { busy: boolean; publish: () => void }) {
    const t = useTranslations('content');
    const [open, setOpen] = useState(false);
    useKeys((key) => {
        if (key.toLowerCase() !== 'p' || busy) return false;
        setOpen(true);
        return true;
    });
    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('review.askTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {t('review.publishHint')}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
                    <AlertDialogAction onClick={publish}>
                        {t('review.publish')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

const schema = z.object({ note: z.string().trim().min(1).max(1000) });

/** A decision that needs a reason. */
function Decide({
    action,
    hotkey,
    onward,
    send,
    refused,
}: {
    action: 'return' | 'archive';
    hotkey?: string;
    /** Where to go afterwards. */
    onward: string;
    send: (note: string) => Promise<unknown>;
    /** Says whether the page explains the error itself. The dialog closes and keeps the reason. */
    refused?: (error: unknown) => boolean;
}) {
    const t = useTranslations('content');
    const field = useId();
    const router = useRouter();
    const toast = useToast();
    const message = useErrorMessage();
    const [open, setOpen] = useState(false);
    const decide = useMutation({ mutationFn: send });
    const form = useForm({
        resolver: zodResolver(schema),
        defaultValues: { note: '' },
    });
    const wrong = form.formState.errors.note;
    useKeys((key) => {
        if (!hotkey || key.toLowerCase() !== hotkey) return false;
        decide.reset();
        setOpen(true);
        return true;
    });
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (next) decide.reset();
                setOpen(next);
            }}
        >
            <DialogTrigger asChild>
                <Button variant="outline">{t(`review.${action}`)}</Button>
            </DialogTrigger>
            <DialogContent closeLabel={t('close')}>
                <DialogHeader>
                    <DialogTitle>{t(`review.${action}Title`)}</DialogTitle>
                    <DialogDescription>
                        {t(`review.${action}Text`)}
                    </DialogDescription>
                </DialogHeader>
                <form
                    noValidate
                    className="grid gap-4"
                    onSubmit={form.handleSubmit(({ note }) =>
                        decide.mutate(note, {
                            onSuccess: () => {
                                toast.success(
                                    action === 'return'
                                        ? 'returned'
                                        : 'archived',
                                );
                                router.push(onward);
                            },
                            onError: (error) => {
                                if (refused?.(error)) setOpen(false);
                            },
                        }),
                    )}
                >
                    <div className="grid gap-2">
                        <Label htmlFor={field}>{t('review.note')}</Label>
                        <Textarea
                            id={field}
                            {...form.register('note')}
                            maxLength={1000}
                            aria-invalid={!!wrong}
                            aria-describedby={
                                wrong ? `${field}-error` : undefined
                            }
                            className="max-h-[50dvh] min-h-28"
                        />
                        {wrong && (
                            <p
                                id={`${field}-error`}
                                role="alert"
                                className="text-destructive text-sm font-semibold"
                            >
                                {t('review.noteRequired')}
                            </p>
                        )}
                    </div>
                    <FormError>
                        {decide.error && message(decide.error)}
                    </FormError>
                    <MorphButton
                        type="submit"
                        variant={
                            action === 'archive' ? 'destructive' : 'default'
                        }
                        className="justify-self-end"
                        phase={decide.isPending ? 'busy' : 'idle'}
                        busyLabel={t(
                            action === 'return'
                                ? 'review.returning'
                                : 'review.archiving',
                        )}
                    >
                        {t(`review.${action}`)}
                    </MorphButton>
                </form>
            </DialogContent>
        </Dialog>
    );
}
