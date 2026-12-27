'use client';

import { MotionConfig } from 'motion/react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { OpenPage } from '@/components/open-page';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import type { ExamSkill, MockExam as Exam } from '../../api/mock-exams';
import { useExam } from '../../hooks/use-mock-exam';
import { Break } from './break';
import { Section } from './section';
import { Speaking, type SpeakingSetup } from './speaking';

/** A mock exam, wherever it stands. The server says where that is. */
export function MockExam({
    id,
    appVersion,
    speaking,
}: {
    id: string;
    /** Kept with what the learner does. */
    appVersion?: string;
    speaking: SpeakingSetup;
}) {
    const t = useTranslations('mockExam');
    const exam = useExam(id);
    const [lost, setLost] = useState(0);
    const { refetch } = exam;
    const reload = useCallback(() => refetch(), [refetch]);
    useStillness();
    return (
        <MotionConfig reducedMotion="always">
            <OpenPage
                bare
                query={exam}
                back={{ href: '/mock-exams', text: t('title') }}
            >
                {(data) => {
                    if (data.stage === 'ABANDONED')
                        return <Abandoned exam={data} />;
                    if (data.stage === 'SUBMITTED')
                        return data.speaking &&
                            ['READY', 'OPEN'].includes(data.speaking.state) ? (
                            <Speaking
                                exam={data}
                                speaking={data.speaking}
                                lost={lost}
                                setup={speaking}
                            />
                        ) : (
                            <ToResult id={id} />
                        );
                    const open = data as Exam & {
                        skill: ExamSkill;
                        startsAt: string;
                        deadlineAt: string;
                    };
                    return data.stage === 'BREAK' ? (
                        <Break
                            key={open.skill}
                            exam={open}
                            lost={lost}
                            reload={reload}
                        />
                    ) : (
                        <Section
                            key={open.skill}
                            exam={open}
                            onLost={setLost}
                            appVersion={appVersion}
                        />
                    );
                }}
            </OpenPage>
        </MotionConfig>
    );
}

/** Nothing moves during an exam but the clock. Dialogs live outside the page, so this is global. */
function useStillness() {
    useEffect(() => {
        const page = document.documentElement;
        page.dataset.still = '';
        return () => {
            delete page.dataset.still;
        };
    }, []);
}

function ToResult({ id }: { id: string }) {
    const router = useRouter();
    // Replaced, so that going back does not lead here and forward again.
    useEffect(() => router.replace(`/mock-exams/${id}/result`), [router, id]);
    return null;
}

function Abandoned({ exam }: { exam: Exam }) {
    const t = useTranslations('mockExam');
    return (
        <StatusScreen
            mood="sad"
            title={t('abandoned.title')}
            text={t('abandoned.text')}
        >
            <Button asChild>
                <Link href={`/mock-exams/tests/${exam.testId}`}>
                    {t('abandoned.again')}
                </Link>
            </Button>
            <Button variant="outline" asChild>
                <Link href="/mock-exams">{t('others')}</Link>
            </Button>
        </StatusScreen>
    );
}
