'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { IconTile, skillLooks } from '@/components/exam/exam-labels';
import { Note } from '@/components/note';
import { OpenPage } from '@/components/open-page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import type { AttemptResult, Paper, Score } from '../../api/attempts';
import type { ExamResult, ExamSkill, ExamSpeaking } from '../../api/mock-exams';
import { useAttemptText } from '../../hooks/use-attempt-text';
import { examResultKey, useExamResult } from '../../hooks/use-mock-exam';
import { essaysOf, stateOf } from '../../utils/gradings';
import {
    formatScore,
    marksOf,
    plain,
    rawScore,
    totalOf,
} from '../../utils/marks';
import { GradingNews, GradingUses } from '../essay-grading';
import { PartList } from '../part-list';
import { ReadingHint } from '../reading-hint';
import { Submitted } from '../submitted';
import { AccessNote } from './access-note';
import { examSkills } from './break';

/** What a mock exam came to: four skills, and the overall score once all of them have one. */
export function MockExamResult({
    id,
    words,
    children,
}: {
    id: string;
    /** Shown below the parts, about the words of this test. */
    words?: (title: string) => ReactNode;
    /** Shown below the parts. */
    children?: ReactNode;
}) {
    const t = useTranslations('mockExam');
    const router = useRouter();
    const query = useExamResult(id);
    const running =
        query.error instanceof ApiError &&
        query.error.code === 'EXAM_NOT_SUBMITTED';
    useEffect(() => {
        if (running) router.replace(`/mock-exams/${id}`);
    }, [running, router, id]);
    if (running) return null;
    return (
        <OpenPage query={query} back={{ href: '/attempts', text: t('title') }}>
            {(result) => (
                <Submitted
                    id={id}
                    removed={(papers) => (
                        <Skills result={result} papers={papers} />
                    )}
                >
                    {(papers, paper, _renew, offline) => (
                        <Scored
                            result={result}
                            papers={papers}
                            paper={paper}
                            offline={offline}
                            words={words}
                        >
                            {children}
                        </Scored>
                    )}
                </Submitted>
            )}
        </OpenPage>
    );
}

function Scored({
    result,
    papers,
    paper,
    offline,
    words,
    children,
}: {
    result: ExamResult;
    papers: AttemptResult;
    paper: Paper;
    offline: boolean;
    words?: (title: string) => ReactNode;
    children?: ReactNode;
}) {
    const t = useTranslations('mockExam');
    const identity = useTranslations('identity');
    const review = useTranslations('practice.result');
    const text = useAttemptText();
    const queries = useQueryClient();
    const { id } = result;

    // An essay was graded meanwhile, so there may be an overall score now.
    const graded = papers.scores.length;
    useEffect(() => {
        void queries.invalidateQueries({ queryKey: examResultKey(id) });
    }, [queries, id, graded]);

    const { missed } = totalOf(papers);
    const answers = `/attempts/${id}/review`;
    return (
        <Workspace
            title={result.testTitle ?? review('testRemoved')}
            description={[
                result.examCode,
                t('title'),
                review('submitted', { when: text.when(result.submittedAt) }),
            ].join(' · ')}
            back={{ href: '/attempts', text: identity('history') }}
        >
            <Skills result={result} papers={papers} />
            {result.speaking.state === 'READY' && (
                <AccessNote access={result.speaking.access} />
            )}
            {result.takenBefore && (
                <Note tone="quiet" title={t('takenBefore.title')}>
                    {t('takenBefore.text')}
                </Note>
            )}
            {children}
            <ReadingHint result={papers} paper={paper} />
            <section aria-labelledby="exam-answers" className="grid gap-3">
                <h2 id="exam-answers" className="text-2xl">
                    {t('result.answers')}
                </h2>
                <PartList
                    result={papers}
                    paper={paper}
                    offline={offline}
                    marks={marksOf(papers)}
                />
                {words?.(paper.title)}
                <GradingUses result={papers} />
                <GradingNews result={papers} />
            </section>
            <div className="flex flex-wrap gap-3 *:max-sm:w-full">
                <Button asChild>
                    <Link href={missed ? `${answers}?show=missed` : answers}>
                        {missed
                            ? review('reviewMissed', { count: plain(missed) })
                            : review('review')}
                    </Link>
                </Button>
                <Button variant="outline" asChild>
                    <Link href="/mock-exams">{t('others')}</Link>
                </Button>
            </div>
            <p className="text-muted-foreground max-w-prose text-sm font-semibold">
                {t('result.disclaimer')}
            </p>
        </Workspace>
    );
}

function Skills({
    result,
    papers,
}: {
    result: ExamResult;
    papers: AttemptResult;
}) {
    const t = useTranslations('mockExam');
    return (
        <>
            <Overall result={result} />
            <Card className="gap-0 px-5 py-1 md:px-7">
                <h2 className="sr-only">{t('result.skills')}</h2>
                <div>
                    {examSkills.map((skill) => (
                        <SkillRow
                            key={skill}
                            skill={skill}
                            result={result}
                            papers={papers}
                        />
                    ))}
                </div>
            </Card>
        </>
    );
}

function Overall({
    result: { overall, missing, examCode },
}: {
    result: ExamResult;
}) {
    const t = useTranslations('mockExam.result');
    const content = useTranslations('content');
    return (
        <section
            data-slot="overall"
            aria-label={t('overall')}
            className="bg-brand flex flex-wrap items-center gap-x-8 gap-y-3 rounded-3xl p-5 md:px-8"
        >
            {overall ? (
                <>
                    <div className="min-w-0 flex-1 basis-56">
                        <h2 className="text-2xl md:text-3xl">
                            {examCode === 'IELTS'
                                ? t('band', { score: overall.score.toFixed(1) })
                                : overall.level
                                  ? t(`level.${overall.level as 'B1'}`)
                                  : t('level.none')}
                        </h2>
                        <p className="font-semibold">{t('estimate')}</p>
                    </div>
                    <p className="font-bold md:text-right">
                        <span className="font-heading block text-6xl leading-none font-extrabold tabular-nums">
                            {overall.score.toFixed(1)}
                            {examCode === 'VSTEP' && (
                                <span className="text-[0.5em]">/10</span>
                            )}
                        </span>
                        {t('overall')}
                    </p>
                </>
            ) : (
                <div>
                    <h2 className="text-2xl md:text-3xl">{t('noOverall')}</h2>
                    <p className="font-semibold">
                        {t('missing', {
                            skills: missing
                                .map((skill) => content(`skill.${skill}`))
                                .join(', '),
                        })}
                    </p>
                </div>
            )}
        </section>
    );
}

function SkillRow({
    skill,
    result,
    papers,
}: {
    skill: ExamSkill;
    result: ExamResult;
    papers: AttemptResult;
}) {
    const t = useTranslations('mockExam.result');
    const practice = useTranslations('practice');
    const name = useTranslations('content')(`skill.${skill}`);
    const text = useAttemptText();
    const score = result.scores.find((one) => one.skill === skill);
    const { speaking } = result;
    const spoken = skill === 'SPEAKING';
    const line = score
        ? judged(score)
            ? practice('marks', { marks: rawScore(score) })
            : t('byAi')
        : spoken
          ? t(`speaking.${speaking.state}`, {
                when: text.when(speaking.deadlineAt),
            })
          : t(
                essaysOf(papers).some((essay) => stateOf(essay) === 'waiting')
                    ? 'writingWaiting'
                    : 'writingOpen',
            );
    return (
        <section className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 not-first:border-t">
            <IconTile {...skillLooks[skill]} />
            <div className="min-w-0 flex-1 basis-44">
                <h3 className="font-sans text-lg leading-snug font-extrabold">
                    {name}
                </h3>
                <p className="text-muted-foreground text-sm font-semibold">
                    {line}
                </p>
            </div>
            {score && (
                <p className="text-right font-bold">
                    <span className="font-heading block text-3xl leading-none font-extrabold tabular-nums">
                        {formatScore(score)}
                    </span>
                    <span className="text-sm">{practice('estimate')}</span>
                </p>
            )}
            {spoken && <SpeakingDoor examId={result.id} speaking={speaking} />}
        </section>
    );
}

const judged = ({ skill }: Score) =>
    skill === 'LISTENING' || skill === 'READING';

function SpeakingDoor({
    examId,
    speaking: { state, access, sessionId },
}: {
    examId: string;
    speaking: ExamSpeaking;
}) {
    const t = useTranslations('mockExam.result.door');
    const open =
        state === 'OPEN' || (state === 'READY' && access === 'AVAILABLE');
    const told = state === 'GRADED' || state === 'GRADING_FAILED';
    if (!open && !told) return null;
    return (
        <Button variant={open ? 'default' : 'secondary'} asChild>
            <Link
                href={open ? `/mock-exams/${examId}` : `/speaking/${sessionId}`}
            >
                {t(open ? 'open' : (state as 'GRADED'))}
            </Link>
        </Button>
    );
}
