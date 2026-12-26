import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { useExamText } from '@/components/exam/exam-labels';
import { cn } from '@/lib/utils';
import type { MyPost, PostStatus, Step } from '../api/posts';

const tones = {
    DRAFT: 'bg-muted text-foreground',
    IN_REVIEW: 'bg-info-soft text-info',
    PUBLISHED: 'bg-success-soft text-success',
    REMOVED: 'bg-destructive-soft text-destructive',
    RETURNED: 'bg-warning-soft text-warning',
} as const;

export function PostBadge({
    status,
    returned = false,
}: {
    status: PostStatus;
    returned?: boolean;
}) {
    const t = useTranslations('blog.status');
    const shown = returned ? 'RETURNED' : status;
    return (
        <Badge className={cn('h-7 px-3 text-[0.8125rem]', tones[shown])}>
            {t(shown)}
        </Badge>
    );
}

/** What a reviewer said last, while the author has not answered with a new submission. */
export const openNote = (step?: Step | null) =>
    step && ['RETURN', 'REMOVE'].includes(step.action) ? step : null;

export const isReturned = ({ status, lastStep }: MyPost) =>
    status === 'DRAFT' && lastStep?.action === 'RETURN';

/** The words of a reviewer, for the author. */
export function ReviewerNote({ step }: { step: Step }) {
    const t = useTranslations('blog');
    const text = useExamText();
    return (
        <p className="bg-warning-soft rounded-2xl px-4 py-2.5 text-[0.9375rem] break-words whitespace-pre-line">
            <strong className="font-extrabold">
                {t(step.action === 'REMOVE' ? 'removedOn' : 'returnedOn', {
                    date: text.date(step.createdAt),
                })}
            </strong>{' '}
            {step.note}
        </p>
    );
}

/** Every step so far. Authors do not learn who decided. */
export function PostSteps({ steps }: { steps: Step[] }) {
    const t = useTranslations('blog');
    const text = useExamText();
    if (!steps.length) return null;
    return (
        <section className="grid gap-3">
            <h2 className="font-sans text-base font-extrabold">{t('steps')}</h2>
            <ol className="grid gap-4">
                {steps.map(({ id, action, actorName, createdAt, note }) => (
                    <li key={id} className="min-w-0 break-words">
                        <p className="font-extrabold">
                            {t(`step.${action}`)}
                            {actorName && ` · ${actorName}`}
                        </p>
                        <p className="text-muted-foreground text-sm font-semibold tabular-nums">
                            {text.date(createdAt)}, {text.time(createdAt)}
                        </p>
                        {note && (
                            <p className="mt-1 whitespace-pre-line">{note}</p>
                        )}
                    </li>
                ))}
            </ol>
        </section>
    );
}
