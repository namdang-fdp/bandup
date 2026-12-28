import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { WelcomeScreen } from '@/components/welcome-screen';
import { useAccount } from '@/lib/auth/use-account';
import { useOpen } from '@/lib/control/use-pulse';
import { daysUntil, fromIsoDate } from '@/lib/dates';
import type { ExamCode, Skill } from '@/lib/exam/exam-structure';
import { useTests } from '../hooks/use-attempts';

/** Days in which a whole exam says more than one more part. */
const soon = 30;

export type Weakest = { exam: ExamCode; skill: Skill };

/** One thing to begin with, chosen by what the learner just said. */
export function WelcomeTask({
    weakest,
    onBack,
}: {
    /** The lowest of the scores that were just entered. */
    weakest?: Weakest;
    onBack: () => void;
}) {
    const t = useTranslations('welcome');
    const content = useTranslations('content');
    const { targetExam, examDate } = useAccount().profile;
    const talks = useOpen('SPEAKING_ROOM');
    const sitsExams = useOpen('MOCK_EXAM');
    const exam = weakest?.exam ?? targetExam ?? undefined;
    // Speaking has a room of its own.
    const skill =
        weakest && weakest.skill !== 'SPEAKING' ? weakest.skill : 'READING';
    const papers = useTests({ examCode: exam, skill, size: 1 });
    const whole = useTests({
        kind: 'FULL',
        examCode: targetExam ?? undefined,
        size: 1,
    });
    const date = fromIsoDate(examDate ?? '');
    const days = date ? daysUntil(date) : -1;
    const has = ({ data }: typeof papers) => !!data?.data.length;

    const task = () => {
        if (weakest?.skill === 'SPEAKING' && talks)
            return { name: 'SPEAKING', href: '/speaking' } as const;
        if (weakest && skill === weakest.skill && has(papers))
            return {
                name: 'WEAKEST',
                href: `/practice?exam=${exam}&skill=${skill}`,
            } as const;
        if (sitsExams && days >= 0 && days <= soon && has(whole))
            return { name: 'MOCK_EXAM', href: '/mock-exams' } as const;
        if (targetExam && skill === 'READING' && has(papers))
            return {
                name: 'READING',
                href: '/practice?skill=READING',
            } as const;
        return { name: 'DECKS', href: '/decks/shared' } as const;
    };
    // A list that fails counts as an empty one.
    const waiting = papers.isPending || whole.isPending;
    const { name, href } = task();
    const values = { skill: content(`skill.${skill}`), days };
    return (
        <WelcomeScreen
            step={5}
            line={t('task.line')}
            title={
                waiting ? t('task.choosing') : t(`task.${name}.title`, values)
            }
            onBack={onBack}
        >
            {!waiting && (
                <>
                    <p className="text-muted-foreground text-lg font-semibold text-pretty">
                        {t(`task.${name}.text`, values)}
                    </p>
                    <div className="mt-auto grid gap-2 sm:mt-4">
                        <Button size="lg" asChild>
                            <Link href={href}>
                                {t(`task.${name}.open`, values)}
                            </Link>
                        </Button>
                        <Button size="lg" variant="ghost" asChild>
                            <Link href="/home">{t('home')}</Link>
                        </Button>
                    </div>
                </>
            )}
        </WelcomeScreen>
    );
}
