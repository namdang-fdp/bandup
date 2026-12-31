import { useTranslations } from 'use-intl';
import { scopeOf } from './scope';
import type { ExamCode } from '../../../../frontend/src/lib/exam/exam-structure';
import { usePartName } from '~/lib/use-part-name';

/** "Đọc: Bài đọc 1, Bài đọc 2 · Viết". A whole skill is named without its parts. */
export function usePartList() {
    const t = useTranslations('content');
    const partName = usePartName();
    return (exam: ExamCode, partCodes: string[]) =>
        scopeOf(exam, partCodes)
            .map(({ skill, parts, whole }) =>
                whole
                    ? t(`skill.${skill}`)
                    : `${t(`skill.${skill}`)}: ${parts.map((code) => partName(code)).join(', ')}`,
            )
            .join(' · ');
}
