import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';

const tones = {
    PENDING: 'bg-info-soft text-info',
    REJECTED: 'bg-destructive-soft text-foreground',
    RETURNED: 'bg-warning-soft text-foreground',
    DELETED: 'bg-muted text-muted-foreground',
    DRAFT: 'bg-muted text-muted-foreground',
    IN_REVIEW: 'bg-info-soft text-info',
    PUBLISHED: 'bg-success-soft text-success',
    ARCHIVED: 'bg-muted text-muted-foreground',
};

/** Where an item is now: with the machine, or in the life of what it became. */
export function StateBadge({
    state,
    count = 1,
}: {
    state: string;
    /** How many items are there. */
    count?: number;
}) {
    const t = useTranslations('intake.state');
    return (
        <Badge
            className={`h-7 px-3 text-[0.8125rem] ${tones[state as 'PENDING']}`}
        >
            {t(state as 'PENDING')}
            {count > 1 && ` ${count}`}
        </Badge>
    );
}
