import { useTranslations } from 'next-intl';
import { useExamText } from '@/components/exam/exam-labels';
import type { AttemptSummary } from '../api/attempts';
import { scopeOf } from '../utils/scope';

/** What was taken and when, in the language of the page. */
export function useAttemptText() {
    const t = useTranslations('practice');
    const content = useTranslations('content');
    const text = useExamText();
    /** "Nghe · Đọc: Bài đọc 2". A skill without parts was taken as a whole. */
    const parts = ({
        examCode,
        partCodes,
    }: Pick<AttemptSummary, 'examCode' | 'partCodes'>) =>
        scopeOf(examCode, partCodes)
            .map(({ skill, parts, whole }) => {
                const name = content(`skill.${skill}`);
                return whole
                    ? name
                    : `${name}: ${parts.map((code) => text.part(code, false)).join(', ')}`;
            })
            .join(' · ');
    const when = (value: string) => {
        const time = text.time(value);
        return new Date(value).toDateString() === new Date().toDateString()
            ? t('today', { time })
            : t('onDay', { time, date: text.date(value) });
    };
    return { ...text, parts, when };
}
