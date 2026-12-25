import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { Lesson } from '../api/lessons';

export function LessonBadges({
    lesson: { status, transcriptStatus },
}: {
    lesson: Pick<Lesson, 'status' | 'transcriptStatus'>;
}) {
    const t = useTranslations('content.lessons');
    return (
        <>
            {transcriptStatus !== 'IDLE' && (
                <Badge
                    className={
                        transcriptStatus === 'FAILED'
                            ? 'bg-destructive-soft text-destructive'
                            : 'bg-info-soft text-info'
                    }
                >
                    {t(`transcriptStatus.${transcriptStatus}`)}
                </Badge>
            )}
            <Badge
                className={cn(
                    status === 'PUBLISHED'
                        ? 'bg-success-soft text-success'
                        : 'bg-muted text-muted-foreground',
                )}
            >
                {t(`status.${status}`)}
            </Badge>
        </>
    );
}
