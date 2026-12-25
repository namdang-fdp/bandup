import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { Ideas } from '../api/ideas';

/** Why no answer can be submitted now. Nothing when one can. */
export function blocked({ available, leftToday, questions }: Ideas) {
    if (!available) return 'unavailable';
    if (questions.some(({ latest }) => latest?.status === 'SUBMITTED'))
        return 'waiting';
    return leftToday > 0 ? undefined : 'none';
}

export function IdeasOff({ ideas }: { ideas: Ideas }) {
    const t = useTranslations('ideas');
    const reason = blocked(ideas);
    const waiting = ideas.questions.find(
        ({ latest }) => latest?.status === 'SUBMITTED',
    )?.latest;
    // Always there, so a screen reader hears the text when it comes.
    return (
        <div role="status" className="empty:hidden">
            {reason && (
                <Alert
                    role="presentation"
                    className="bg-info-soft border-transparent"
                >
                    <Info />
                    <AlertDescription className="text-foreground">
                        <p>
                            {t(`off.${reason}`)}{' '}
                            {reason === 'waiting' && waiting && (
                                <Link
                                    href={`/ideas/${waiting.id}`}
                                    className="text-brand-text font-bold underline"
                                >
                                    {t('off.open')}
                                </Link>
                            )}
                        </p>
                    </AlertDescription>
                </Alert>
            )}
        </div>
    );
}
