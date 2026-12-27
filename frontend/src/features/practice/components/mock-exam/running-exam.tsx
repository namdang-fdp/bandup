import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useAttemptText } from '../../hooks/use-attempt-text';
import { useRunningExam } from '../../hooks/use-mock-exam';
import { AbandonButton } from '../abandon-button';

/** The exam that is running right now: its clock does not wait. Nothing when there is none. */
export function RunningExam() {
    const t = useTranslations('mockExam.running');
    const text = useAttemptText();
    const { data: exam } = useRunningExam();
    if (!exam) return null;
    return (
        <section className="bg-brand flex flex-col gap-4 rounded-3xl p-5 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
                <h2 className="font-sans text-lg leading-snug font-extrabold break-words">
                    {t('title', { title: exam.testTitle })}
                </h2>
                <p className="text-sm font-semibold">
                    {t('text', { when: text.when(exam.startedAt) })}
                </p>
            </div>
            <div className="flex items-center gap-2 md:flex-row-reverse">
                <Button asChild className="flex-1 md:flex-none">
                    <Link href={`/mock-exams/${exam.id}`}>{t('goBack')}</Link>
                </Button>
                <AbandonButton
                    attempt={{
                        id: exam.id,
                        testTitle: exam.testTitle,
                        mode: 'MOCK_EXAM',
                    }}
                />
            </div>
        </section>
    );
}
