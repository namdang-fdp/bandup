import { useTranslations } from 'next-intl';
import { useExamText } from '@/components/exam/exam-labels';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ManagedTest, TestDraft } from '../api/tests';

const tones = {
    DRAFT: 'bg-muted text-muted-foreground',
    IN_REVIEW: 'bg-info-soft text-info',
    PUBLISHED: 'bg-success-soft text-success',
    ARCHIVED: 'bg-muted text-muted-foreground',
    RETURNED: 'bg-warning-soft text-warning',
};

/** A draft that a reviewer sent back has a status of its own for the author. */
export function StatusBadge({
    status,
    returned = false,
}: {
    status: TestDraft['status'];
    returned?: boolean;
}) {
    const t = useTranslations('content.status');
    const shown = returned ? 'RETURNED' : status;
    return (
        <Badge className={cn('h-7 px-3 text-[0.8125rem]', tones[shown])}>
            {t(shown)}
        </Badge>
    );
}

export const isReturned = ({ status, lastReview }: ManagedTest) =>
    status === 'DRAFT' && lastReview?.action === 'REQUEST_CHANGES';

/** useExamText, plus a line about a whole test. */
export function useTestText() {
    const t = useTranslations('content');
    const text = useExamText();
    /** The scope of a whole test, with how long it takes. */
    const about = (test: TestDraft) =>
        [
            text.scope({
                ...test,
                skills: [...new Set(test.sections.map(({ skill }) => skill))],
                partCode:
                    test.kind === 'PART'
                        ? test.sections[0]?.partCode
                        : undefined,
            }),
            test.durationSeconds &&
                t('view.minutes', {
                    count: Math.round(test.durationSeconds / 60),
                }),
            t(`source.${test.sourceType}`) +
                (test.sourceRef ? `: ${test.sourceRef}` : ''),
            test.topic && t(`topic.${test.topic}`),
            test.difficulty && t(`difficulty.${test.difficulty}`),
        ]
            .filter(Boolean)
            .join(' · ');
    return { ...text, about };
}
