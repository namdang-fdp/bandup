import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { FormError } from '@/components/form-error';
import { Note } from '@/components/note';
import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { ExamSkill, MockExam } from '../../api/mock-exams';
import { useCountdown, useIsPast } from '../../hooks/use-countdown';
import { useEndBreak } from '../../hooks/use-mock-exam';

export const examSkills: ExamSkill[] = [
    'LISTENING',
    'READING',
    'WRITING',
    'SPEAKING',
];

type OnBreak = MockExam & {
    skill: ExamSkill;
    startsAt: string;
    deadlineAt: string;
};

/** Between two skills. The next one starts by itself. */
export function Break({
    exam,
    lost,
    reload,
}: {
    exam: OnBreak;
    /** Answers of the last skill that came too late. */
    lost: number;
    reload: () => unknown;
}) {
    const t = useTranslations('mockExam.break');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const goOn = useEndBreak(exam.id);
    const left = useCountdown(exam.startsAt)!;
    const over = useIsPast(exam.startsAt);
    // The clock of the server opens the next skill, and this page may be a moment ahead of it.
    useEffect(() => {
        if (!over) return;
        void reload();
        const timer = setInterval(reload, 1_000);
        return () => clearInterval(timer);
    }, [over, reload]);
    const title = useRef<HTMLHeadingElement>(null);
    useEffect(() => title.current?.focus(), []);

    const at = examSkills.indexOf(exam.skill);
    const next = content(`skill.${exam.skill}`);
    const minutes = Math.round(
        (Date.parse(exam.deadlineAt) - Date.parse(exam.startsAt)) / 60_000,
    );
    return (
        <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 px-5 py-10">
            <div className="grid gap-2">
                <p className="text-muted-foreground font-semibold break-words">
                    {exam.testTitle}
                </p>
                <h1
                    ref={title}
                    tabIndex={-1}
                    className="text-3xl text-balance outline-none"
                >
                    {t('title', {
                        skill: content(`skill.${examSkills[at - 1]}`),
                    })}
                </h1>
            </div>
            {lost > 0 && (
                <Note tone="warning" title={t('lostTitle', { count: lost })}>
                    {t('lostText')}
                </Note>
            )}
            <ol className="bg-card divide-y rounded-3xl border px-5">
                {examSkills.map((skill, i) => (
                    <li
                        key={skill}
                        aria-current={i === at ? 'step' : undefined}
                        className={cn(
                            'flex min-h-12 items-center justify-between gap-4 py-2',
                            i === at ? 'font-extrabold' : 'font-semibold',
                            i !== at && 'text-muted-foreground',
                        )}
                    >
                        <span>{content(`skill.${skill}`)}</span>
                        <span className="text-sm">
                            {i < at
                                ? t('handedIn')
                                : i === at
                                  ? t('next', { minutes })
                                  : t('later')}
                        </span>
                    </li>
                ))}
            </ol>
            <p className="text-lg text-pretty">
                {t.rich('startsIn', {
                    skill: next,
                    time: () => (
                        <span
                            role="timer"
                            className="font-mono font-bold tabular-nums"
                        >
                            {`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
                        </span>
                    ),
                })}
            </p>
            <div className="grid justify-items-start gap-3">
                <Button
                    size="lg"
                    aria-busy={goOn.isPending}
                    disabled={goOn.isPending || over}
                    onClick={() => goOn.mutate()}
                >
                    {t('startNow', { skill: next })}
                </Button>
                <FormError>{goOn.error && message(goOn.error)}</FormError>
            </div>
        </main>
    );
}
