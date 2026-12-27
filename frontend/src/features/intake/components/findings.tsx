import { CircleX, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useExamText } from '@/components/exam/exam-labels';
import type { Finding } from '../api/packages';

/** What the machine noticed: where, then what. */
export function Findings({ findings }: { findings: Finding[] }) {
    const place = usePlace();
    const describe = useFindingText();
    if (!findings.length) return null;
    return (
        <ul className="grid gap-1.5">
            {findings.map((finding, index) => {
                const Icon = finding.blocking ? CircleX : TriangleAlert;
                const where = place(finding);
                return (
                    <li key={index} className="flex gap-2 text-[0.9375rem]">
                        <Icon
                            aria-hidden
                            className={`mt-0.5 size-4.5 shrink-0 ${finding.blocking ? 'text-destructive' : 'text-warning'}`}
                        />
                        <span className="min-w-0 break-words">
                            {where && <strong>{where}: </strong>}
                            {describe(finding)}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

/** "Đọc · Bài đọc 1 · Câu 7". */
function usePlace() {
    const t = useTranslations('intake');
    const { part } = useExamText();
    return ({ part: code, group, question }: Finding) =>
        [
            code && part(code),
            question !== null
                ? t('question', { number: question })
                : group !== null && t('group', { number: group + 1 }),
        ]
            .filter(Boolean)
            .join(' · ');
}

/**
 * The words for a code. Structure problems and refusals have them already; a type that is newer
 * than this page shows its code.
 */
function useFindingText() {
    const own = useTranslations('intake.finding');
    const problem = useTranslations('content.problem');
    const mark = useTranslations('content.origin.mark');
    const error = useTranslations('errors');
    return ({ code, text }: Finding) => {
        const values = { text: text ?? '' };
        if (own.has(code as 'DUPLICATE'))
            return own(code as 'DUPLICATE', values);
        // AI solved it again.
        if (mark.has(code as 'UNSOLVED'))
            return mark(code as 'UNSOLVED', values);
        const words = problem.has(code as 'ANSWER')
            ? problem(code as 'ANSWER')
            : error.has(code as 'NOT_FOUND')
              ? error(code as 'NOT_FOUND')
              : code;
        return text ? `${words} ${text}` : words;
    };
}
