import { useMutation } from '@tanstack/react-query';
import { CircleAlert, Info, LoaderCircle, WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { MorphButton } from '@/components/ui/morph-button';
import { ApiError } from '@/lib/api/errors';
import { comeBackHere, continueWith, stayHere } from '@/lib/auth/social';
import { useClaimFreeAi } from '@/lib/billing/use-my-plan';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import {
    serverNow,
    type AttemptResult,
    type ResultQuestion,
} from '../api/attempts';
import { useGrade, useGradingUses } from '../hooks/use-grading';
import {
    essaysOf,
    formatGrade,
    stateOf,
    usualWait,
    type EssayState,
} from '../utils/gradings';

const askable = (state: EssayState) => state === 'ask' || state === 'failed';

/**
 * What can be done about the grade of one essay, and under it what there is to know. The two are
 * laid out by the grid around them.
 */
export function EssayGrading({
    result,
    question,
    offline,
    children,
}: {
    result: AttemptResult;
    question: ResultQuestion;
    /** Nothing new can be read at the moment. */
    offline: boolean;
    /** Beside the button, such as the way to the essay. */
    children?: ReactNode;
}) {
    const t = useTranslations('practice.grading');
    const message = useErrorMessage();
    const grade = useGrade(result.attemptId);
    const state = stateOf(question);
    const { loading, uses } = useGradingUses(askable(state));
    const slow = useSlow(state === 'waiting', question.grading?.requestedAt);

    // The button that was pressed goes away, and the focus must not go with it.
    const pressed = useRef(false);
    const waiting = useRef<HTMLParagraphElement>(null);
    useEffect(() => {
        if (state === 'waiting' && pressed.current) waiting.current?.focus();
        pressed.current = false;
    }, [state]);

    // Without an answer about the plan, Spring decides.
    const open = askable(state) && (!uses || uses.status === 'AVAILABLE');
    const counted = result.scores.some(
        ({ sectionId, skill }) => skill === 'WRITING' && !sectionId,
    );
    return (
        <>
            <div className="flex flex-wrap items-center gap-3 empty:hidden max-md:col-span-full max-md:*:flex-1">
                {state === 'graded' && (
                    <Grade value={formatGrade(question.grading!)} />
                )}
                {state === 'waiting' && (
                    <p
                        ref={waiting}
                        tabIndex={-1}
                        className="text-brand-text flex items-center gap-2 font-extrabold outline-none"
                    >
                        <LoaderCircle
                            aria-hidden="true"
                            className="size-5 animate-spin motion-reduce:animate-none"
                        />
                        {t('waiting')}
                    </p>
                )}
                {children}
                {open && (
                    <MorphButton
                        phase={grade.isPending ? 'busy' : 'idle'}
                        busyLabel={t('asking')}
                        disabled={loading}
                        onClick={() => {
                            pressed.current = true;
                            grade.mutate(question.questionId);
                        }}
                    >
                        {t(state === 'failed' ? 'again' : 'ask')}
                    </MorphButton>
                )}
            </div>
            <div className="col-span-full grid gap-3 empty:hidden">
                {state === 'failed' && (
                    <Note tone="warning" title={t('failedTitle')}>
                        {t('failedText')}
                    </Note>
                )}
                {state === 'waiting' && offline && (
                    <Note tone="offline" title={t('offlineTitle')}>
                        {t('offlineText')}
                    </Note>
                )}
                {slow && !offline && (
                    <Note title={t('slowTitle')}>{t('slowText')}</Note>
                )}
                {state === 'unknown' && (
                    <Note tone="warning" title={t('unknownTitle')}>
                        {t('unknownText')}
                    </Note>
                )}
                {state === 'refused' &&
                    (question.gradingRefusal === 'WRITING_EMPTY' ? (
                        <Note tone="quiet" title={t('blankTitle')}>
                            {t(counted ? 'blankZero' : 'blankText')}
                        </Note>
                    ) : (
                        <Note tone="quiet" title={t('unsupportedTitle')}>
                            {t('kept')}
                        </Note>
                    ))}
                {/* When the plan is why, the note about the plan says so. */}
                {(open || state === 'off') && !!grade.error && (
                    <FormError>{message(grade.error)}</FormError>
                )}
            </div>
        </>
    );
}

/** Whether a grading has been waiting for longer than they usually do. */
function useSlow(waiting: boolean, requestedAt?: string) {
    const [slow, setSlow] = useState<string>();
    useEffect(() => {
        if (!waiting || !requestedAt) return;
        const left = Date.parse(requestedAt) + usualWait - serverNow();
        const timer = setTimeout(() => setSlow(requestedAt), Math.max(0, left));
        return () => clearTimeout(timer);
    }, [waiting, requestedAt]);
    return waiting && slow === requestedAt;
}

/** "6.0/10", with the scale smaller. */
export function Grade({
    value,
    className,
}: {
    value: string;
    className?: string;
}) {
    const [score, scale] = value.split('/');
    return (
        <p
            className={cn(
                'font-heading text-3xl leading-none font-extrabold tabular-nums',
                className,
            )}
        >
            {score}
            {scale && <span className="text-[0.5em]">/{scale}</span>}
        </p>
    );
}

/** What a grading costs and what is left, once for all essays of an attempt. */
export function GradingUses({ result }: { result: AttemptResult }) {
    const t = useTranslations('practice.grading');
    const text = useExamText();
    const states = essaysOf(result).map(stateOf);
    const asking = states.some(askable);
    const shown = asking || states.includes('waiting');
    const { uses } = useGradingUses(shown);
    // The button goes away once it worked, and the focus must not go with it.
    const claimed = useRef(false);
    const known = uses?.status === 'AVAILABLE' || uses?.status === 'EXHAUSTED';
    const line = useRef<HTMLParagraphElement>(null);
    useEffect(() => {
        if (known && claimed.current) line.current?.focus();
        if (known) claimed.current = false;
    }, [known]);
    if (!shown) return null;
    if (asking && uses?.status === 'CLAIM_REQUIRED')
        return <ClaimUses onClaim={() => (claimed.current = true)} />;
    if (asking && uses && uses.status !== 'AVAILABLE')
        return (
            <Note
                title={
                    uses.status === 'EXHAUSTED'
                        ? t('usedTitle', { quota: uses.quota })
                        : t('lockedTitle')
                }
            >
                {uses.status === 'EXHAUSTED' && uses.resetsAt
                    ? t('usedText', { date: text.date(uses.resetsAt) })
                    : t('kept')}
            </Note>
        );
    return (
        <p
            ref={line}
            tabIndex={-1}
            className="text-muted-foreground font-semibold outline-none empty:hidden"
        >
            {[
                asking && t('cost'),
                known &&
                    (uses.resetsAt
                        ? t('leftUntil', {
                              left: uses.left,
                              quota: uses.quota,
                              date: text.date(uses.resetsAt),
                          })
                        : t('left', { left: uses.left, quota: uses.quota })),
            ]
                .filter(Boolean)
                .join(' ')}
        </p>
    );
}

/** Tells a screen reader how the gradings go, whatever the page shows of them. */
export function GradingNews({ result }: { result: AttemptResult }) {
    const t = useTranslations('practice.grading.news');
    const text = useExamText();
    return (
        <p role="status" className="sr-only">
            {result.sections
                .filter(({ skill }) => skill === 'WRITING')
                .flatMap(({ partCode, groups }) =>
                    groups
                        .flatMap(({ questions }) => questions)
                        .map((essay) => {
                            const state = stateOf(essay);
                            const part = text.part(partCode, false);
                            if (state === 'graded')
                                return t('graded', {
                                    part,
                                    score: formatGrade(essay.grading!),
                                });
                            return state === 'waiting' || state === 'failed'
                                ? t(state, { part })
                                : '';
                        }),
                )
                .filter(Boolean)
                .join(' ')}
        </p>
    );
}

const tones = {
    info: { icon: Info, className: 'bg-info-soft [&>svg]:text-info' },
    warning: {
        icon: CircleAlert,
        className: 'bg-warning-soft [&>svg]:text-warning',
    },
    offline: {
        icon: WifiOff,
        className: 'bg-warning-soft [&>svg]:text-warning',
    },
    quiet: { icon: Info, className: 'bg-muted' },
};

export function Note({
    tone = 'info',
    title,
    children,
}: {
    tone?: keyof typeof tones;
    title: string;
    children: ReactNode;
}) {
    const { icon: Icon, className } = tones[tone];
    return (
        <Alert
            // GradingNews speaks for it.
            role="note"
            className={cn('border-transparent [&>svg]:size-5', className)}
        >
            <Icon aria-hidden="true" />
            <AlertTitle className="line-clamp-none pl-1 font-extrabold tracking-normal">
                {title}
            </AlertTitle>
            <AlertDescription className="text-foreground pl-1">
                {children}
            </AlertDescription>
        </Alert>
    );
}

/** The free uses are given once for each Google account, so without one the way there is shown. */
function ClaimUses({ onClaim }: { onClaim: () => void }) {
    const t = useTranslations('practice.grading');
    const message = useErrorMessage();
    const claim = useClaimFreeAi();
    const link = useMutation({
        mutationFn: async () => {
            comeBackHere();
            await continueWith('google', true);
        },
        onError: stayHere,
    });
    const { reset } = link;
    useEffect(() => {
        // The back button can bring this page back as it was left: on the way to Google.
        const restored = (event: PageTransitionEvent) => {
            if (!event.persisted) return;
            stayHere();
            reset();
        };
        stayHere();
        window.addEventListener('pageshow', restored);
        return () => window.removeEventListener('pageshow', restored);
    }, [reset]);
    const error = link.error ?? claim.error;
    const unlinked =
        claim.error instanceof ApiError &&
        claim.error.code === 'GOOGLE_REQUIRED';
    return (
        <div className="grid justify-items-start gap-3">
            <Note title={t('claimTitle')}>{t('claimText')}</Note>
            {!!error && <FormError>{message(error)}</FormError>}
            {unlinked ? (
                <MorphButton
                    phase={link.isIdle || link.isError ? 'idle' : 'busy'}
                    busyLabel={t('linkGoogle')}
                    onClick={() => link.mutate()}
                >
                    {t('linkGoogle')}
                </MorphButton>
            ) : (
                <MorphButton
                    phase={claim.isPending ? 'busy' : 'idle'}
                    busyLabel={t('claiming')}
                    onClick={() => {
                        onClaim();
                        claim.mutate();
                    }}
                >
                    {t('claim')}
                </MorphButton>
            )}
        </div>
    );
}
