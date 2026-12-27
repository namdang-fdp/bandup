import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Note } from '@/components/note';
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
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type {
    ExamSpeaking,
    MockExam,
    OpenSpeaking,
} from '../../api/mock-exams';
import { useAttemptText } from '../../hooks/use-attempt-text';
import { useOpenSpeaking, useSkipSpeaking } from '../../hooks/use-mock-exam';
import { AccessNote } from './access-note';

/** What the speaking room knows about the learner. It belongs to another feature. */
export type SpeakingSetup = {
    choices: OpenSpeaking;
    /** Tries the microphone. */
    check: ReactNode;
};

/** After the papers: the way into the speaking room, or past it. */
export function Speaking({
    exam,
    speaking,
    lost,
    setup,
}: {
    exam: MockExam;
    speaking: ExamSpeaking;
    lost: number;
    setup: SpeakingSetup;
}) {
    const t = useTranslations('mockExam.speaking');
    const pause = useTranslations('mockExam.break');
    const room = useTranslations('speaking.setup');
    const text = useAttemptText();
    const message = useErrorMessage();
    const open = useOpenSpeaking(exam.id);
    const title = useRef<HTMLHeadingElement>(null);
    useEffect(() => title.current?.focus(), []);

    const { access, endReason, state } = speaking;
    const inside = state === 'OPEN';
    const running =
        open.error instanceof ApiError && open.error.code === 'SPEAKING_RUNNING'
            ? (open.error.details as { sessionId?: string } | undefined)
                  ?.sessionId
            : undefined;
    const busy = open.isPending || open.isSuccess;
    return (
        <main className="mx-auto grid min-h-dvh max-w-2xl content-center gap-6 px-5 py-10">
            <div className="grid gap-2">
                <p className="text-muted-foreground font-semibold break-words">
                    {exam.testTitle}
                </p>
                <h1
                    ref={title}
                    tabIndex={-1}
                    className="text-3xl text-balance outline-none"
                >
                    {t(inside ? 'openTitle' : 'title')}
                </h1>
                <p className="text-lg text-pretty">
                    {inside
                        ? t('openText')
                        : t('text', { when: text.when(speaking.deadlineAt) })}
                </p>
            </div>
            {lost > 0 && (
                <Note
                    tone="warning"
                    title={pause('lostTitle', { count: lost })}
                >
                    {pause('lostText')}
                </Note>
            )}
            {!inside && endReason && (
                <Note tone="warning" title={t('againTitle')}>
                    {t(
                        endReason === 'BUSY'
                            ? 'busy'
                            : endReason === 'FAILED'
                              ? 'failed'
                              : 'unspoken',
                    )}
                </Note>
            )}
            {!inside && access !== 'AVAILABLE' ? (
                <AccessNote access={access} />
            ) : (
                !inside && (
                    <div className="bg-card grid justify-items-center gap-4 rounded-3xl border px-5 py-6 text-center">
                        {setup.check}
                        <p className="text-muted-foreground max-w-prose text-sm font-semibold text-pretty">
                            {room.rich('privacy', {
                                link: (chunks) => (
                                    <Link
                                        href="/privacy"
                                        target="_blank"
                                        className="text-brand-text font-bold underline"
                                    >
                                        {chunks}
                                    </Link>
                                ),
                            })}
                        </p>
                    </div>
                )
            )}
            {running ? (
                <Note title={room('runningTitle')}>
                    <Link
                        href={`/speaking/${running}/room`}
                        className="text-brand-text font-bold underline"
                    >
                        {room('runningBack')}
                    </Link>
                </Note>
            ) : (
                <FormError>{open.error && message(open.error)}</FormError>
            )}
            <div className="flex flex-wrap items-center gap-3 *:max-sm:w-full">
                {inside ? (
                    <Button size="lg" asChild>
                        <Link href={`/mock-exams/${exam.id}/room`}>
                            {t('goBack')}
                        </Link>
                    </Button>
                ) : (
                    access === 'AVAILABLE' && (
                        <Button
                            size="lg"
                            aria-busy={busy}
                            disabled={busy}
                            onClick={() => open.mutate(setup.choices)}
                        >
                            {busy ? room('entering') : t('enter')}
                        </Button>
                    )
                )}
                <Button size="lg" variant="outline" asChild>
                    <Link href={`/mock-exams/${exam.id}/result`}>
                        {t('later')}
                    </Link>
                </Button>
                {!inside && <Skip examId={exam.id} />}
            </div>
        </main>
    );
}

/** Leaves the speaking part out, after asking: there is no way back. */
function Skip({ examId }: { examId: string }) {
    const t = useTranslations('mockExam.speaking.skip');
    const message = useErrorMessage();
    const skip = useSkipSpeaking(examId);
    const [open, setOpen] = useState(false);
    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => {
                if (skip.isPending) return;
                skip.reset();
                setOpen(next);
            }}
        >
            <AlertDialogTrigger asChild>
                <Button size="lg" variant="ghost">
                    {t('open')}
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('title')}</AlertDialogTitle>
                    <AlertDialogDescription>{t('text')}</AlertDialogDescription>
                </AlertDialogHeader>
                <FormError>{skip.error && message(skip.error)}</FormError>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={skip.isPending}>
                        {t('stay')}
                    </AlertDialogCancel>
                    <Button
                        variant="destructive"
                        aria-busy={skip.isPending}
                        disabled={skip.isPending}
                        onClick={() => skip.mutate()}
                    >
                        {t('open')}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
