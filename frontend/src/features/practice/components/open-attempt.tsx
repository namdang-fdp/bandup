import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import type { AttemptSummary } from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import { openHref } from '../utils/attempt-links';
import { AbandonButton } from './abandon-button';

/** Offers to go on with an attempt that was not submitted. */
export function OpenAttempt({
    attempt,
    title,
}: {
    attempt: AttemptSummary;
    title: string;
}) {
    const t = useTranslations('practice');
    const text = useAttemptText();
    return (
        <section className="bg-brand flex flex-col gap-4 rounded-3xl p-5 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
                <h2 className="font-sans text-lg leading-snug font-extrabold break-words">
                    {title}
                </h2>
                <p className="text-sm font-semibold">
                    {[
                        attempt.examCode,
                        text.parts(attempt),
                        t('startedAt', { when: text.when(attempt.startedAt) }),
                    ].join(' · ')}
                </p>
            </div>
            <div className="flex items-center gap-2 md:flex-row-reverse">
                <Button asChild className="flex-1 md:flex-none">
                    <Link href={openHref(attempt)}>{t('resume')}</Link>
                </Button>
                <AbandonButton attempt={attempt} />
            </div>
        </section>
    );
}
