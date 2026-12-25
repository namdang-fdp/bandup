import { useTranslations } from 'next-intl';
import { useAccount } from '@/lib/auth/use-account';
import { activitySent } from '../utils/activity';
import { questionsOf } from '../utils/questions';
import { usePaper } from './use-attempts';

/** The names of the questions of an attempt, such as "Nghe · Câu 14", and when it was all sent. */
export function useAttemptQuestions(id: string) {
    const t = useTranslations('practice.attempt');
    const content = useTranslations('content.skill');
    const userId = useAccount().session.id;
    const { data: paper } = usePaper(id);
    return {
        title: paper?.title,
        labels:
            paper &&
            new Map(
                paper.sections.flatMap((section) =>
                    questionsOf(section).map(({ id, label }) => [
                        id,
                        `${content(section.skill)} · ${t('question', { label })}`,
                    ]),
                ),
            ),
        sent: () => activitySent(userId, id),
    };
}
