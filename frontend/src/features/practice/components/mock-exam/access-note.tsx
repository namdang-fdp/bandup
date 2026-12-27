import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Note } from '@/components/note';
import type { ExamSpeaking } from '../../api/mock-exams';

/** Why the speaking part cannot be taken now. Nothing while it can. */
export function AccessNote({ access }: { access: ExamSpeaking['access'] }) {
    const t = useTranslations('mockExam.speaking.access');
    if (access === 'AVAILABLE') return null;
    return (
        <Note title={t(`${access}.title`)}>
            {t(`${access}.text`)}
            {access !== 'OFF' && (
                <Link
                    href="/account/plan"
                    className="text-brand-text mt-1 block font-bold underline"
                >
                    {t('plan')}
                </Link>
            )}
        </Note>
    );
}
