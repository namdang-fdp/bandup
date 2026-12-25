'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import {
    IconTile,
    skillLooks,
    useExamText,
} from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import type { ExamCode, Skill } from '@/lib/exam/exam-structure';
import type {
    Point,
    Progress as Data,
    SkillProgress,
    StartingPoint,
} from '../api/analytics';
import { useGoalProgress } from '../hooks/use-analytics';
import { percent } from '../utils/confidence';
import { ScoreChart } from './score-chart';

/** Speaking cannot be practised yet. */
const skills: Skill[] = ['LISTENING', 'READING', 'WRITING'];
const fourWeeksMs = 28 * 864e5;
type Span = 'month' | 'all';

/** Where the scores of each skill go, what to practise next, and how far the goal is. */
export function Progress() {
    const t = useTranslations('analytics.progress');
    const placement = useTranslations('placement.start');
    const [picked, pick] = useState<ExamCode>();
    const [span, setSpan] = useState<Span>('all');
    const [now] = useState(() => Date.now());
    const { exam, taken, query } = useGoalProgress(picked);
    const exams = [...new Set([exam, ...taken])].sort();
    return (
        <Workspace
            title={t('title')}
            actions={
                query.data &&
                taken.length > 0 && (
                    <>
                        {exams.length > 1 && (
                            <Segments
                                label={t('exam')}
                                value={exam}
                                onChange={pick}
                                items={exams.map((value) => ({
                                    value,
                                    text: value,
                                }))}
                            />
                        )}
                        <Segments
                            label={t('span')}
                            value={span}
                            onChange={setSpan}
                            items={[
                                { value: 'month', text: t('month') },
                                { value: 'all', text: t('all') },
                            ]}
                        />
                    </>
                )
            }
        >
            <ListState query={query}>
                {(data) =>
                    data.skills.length ? (
                        <div
                            aria-busy={query.isPlaceholderData}
                            className="grid gap-6 transition-opacity aria-busy:opacity-60"
                        >
                            <Goal data={data} />
                            <ul className="grid gap-6 lg:grid-cols-2">
                                {data.skills.map((skill) => (
                                    <SkillCard
                                        key={skill.skill}
                                        exam={data.exam}
                                        progress={skill}
                                        since={
                                            span === 'month'
                                                ? now - fourWeeksMs
                                                : 0
                                        }
                                    />
                                ))}
                            </ul>
                        </div>
                    ) : query.isPlaceholderData ? null : (
                        <Card className="enter items-center gap-4 px-6 py-14 text-center">
                            <Image
                                src="/bu-writing.svg"
                                width={150}
                                height={150}
                                alt=""
                            />
                            <h2 className="text-2xl">{t('emptyTitle')}</h2>
                            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                {t('emptyText')}
                            </p>
                            <Button asChild>
                                <Link href={`/practice?exam=${exam}`}>
                                    {t('emptyStart')}
                                </Link>
                            </Button>
                            <Button asChild variant="ghost">
                                <Link href="/placement">
                                    {placement('set')}
                                </Link>
                            </Button>
                        </Card>
                    )
                }
            </ListState>
        </Workspace>
    );
}

function Goal({ data }: { data: Data }) {
    const t = useTranslations('analytics.goal');
    const content = useTranslations('content');
    const { targetExam, targetLevel } = useAccount().profile;
    // The goal is for the other exam, so it says nothing here.
    if (targetExam && targetExam !== data.exam) return null;
    if (!targetExam || !targetLevel)
        return (
            <Card className="flex-row flex-wrap items-center justify-between gap-4 px-5 py-5 md:px-7">
                <div className="min-w-0 flex-1 basis-60">
                    <h2 className="text-xl">{t('noneTitle')}</h2>
                    <p className="text-muted-foreground font-semibold text-pretty">
                        {t('noneText')}
                    </p>
                </div>
                <Button asChild className="max-sm:w-full">
                    <Link href="/account">{t('set')}</Link>
                </Button>
            </Card>
        );
    return (
        <section
            aria-labelledby="goal"
            className="bg-brand grid gap-4 rounded-3xl px-5 py-5 md:px-8 md:py-6"
        >
            <h2 id="goal" className="text-2xl">
                {t('title', { goal: `${targetExam} ${targetLevel}` })}
            </h2>
            <dl className="divide-brand-text/15 grid divide-y">
                {skills.map((skill) => (
                    <div
                        key={skill}
                        className="flex flex-wrap gap-x-4 py-2.5 first:pt-0"
                    >
                        <dt className="w-20 shrink-0 font-extrabold">
                            {content(`skill.${skill}`)}
                        </dt>
                        <dd className="min-w-0 flex-1 basis-52 font-semibold text-pretty">
                            <Ready
                                progress={data.skills.find(
                                    (one) => one.skill === skill,
                                )}
                            />
                        </dd>
                    </div>
                ))}
            </dl>
            <p className="text-sm font-semibold text-pretty">{t('noExam')}</p>
        </section>
    );
}

function Ready({ progress }: { progress?: SkillProgress }) {
    const t = useTranslations('analytics.goal');
    const readiness = progress?.readiness;
    if (!readiness || !progress.points.length) return t('noScore');
    const { status, moreTests, sureRatio } = readiness;
    const score = readiness.score.toFixed(1);
    const sure = sureRatio === null ? 0 : percent(sureRatio);
    if (status === 'NEED_TESTS') return t('needTests', { moreTests, score });
    if (status === 'NEED_SURE') return t('needSure', { score, sure });
    if (status === 'SURE_UNKNOWN') return t('sureUnknown', { score });
    return sureRatio === null
        ? t('ready', { score })
        : t('readySure', { score, sure });
}

/** Where the learner started, until there is a score to show. */
function Start({ start, exam }: { start: StartingPoint; exam: ExamCode }) {
    const t = useTranslations('placement.start');
    return (
        <div className="grid gap-1">
            <p className="font-heading text-3xl font-extrabold tabular-nums">
                {start.exam} {start.score.toFixed(1)}
            </p>
            <p className="font-bold">
                {t('title')} · <StartText start={start} short />
            </p>
            {start.exam !== exam && (
                <p className="text-muted-foreground text-sm font-semibold text-pretty">
                    {t('otherExam', { from: start.exam, to: exam })}
                </p>
            )}
        </div>
    );
}

function StartText({
    start: { exam, score, source, takenOn },
    short = false,
}: {
    start: StartingPoint;
    /** The score is already there. */
    short?: boolean;
}) {
    const t = useTranslations('placement.start');
    const { date } = useExamText();
    const from = t(source, { date: date(`${takenOn}T00:00`) });
    return short ? from : `${exam} ${score.toFixed(1)}, ${from}`;
}

function SkillCard({
    exam,
    progress,
    since,
}: {
    exam: ExamCode;
    progress: SkillProgress;
    since: number;
}) {
    const t = useTranslations('analytics.progress');
    const placement = useTranslations('placement.start');
    const content = useTranslations('content');
    const { skill, sureRatio, weak, readiness } = progress;
    const name = content(`skill.${skill}`);
    const start = progress.start;
    const points = progress.points.filter(
        ({ submittedAt }) => Date.parse(submittedAt) >= since,
    );
    return (
        <li className="contents">
            <Card className="min-w-0 gap-5 px-5 py-5 md:px-7 md:py-6">
                <div className="flex items-center gap-3">
                    <IconTile {...skillLooks[skill]} />
                    <h2 className="text-2xl">{name}</h2>
                </div>
                {points.length ? (
                    <>
                        <LastScore
                            point={points.at(-1)!}
                            max={exam === 'VSTEP' ? 10 : 9}
                        />
                        <ScoreChart
                            exam={exam}
                            skills={[{ skill, points }]}
                            goal={readiness?.score}
                        />
                    </>
                ) : start && !progress.points.length ? (
                    <Start start={start} exam={exam} />
                ) : (
                    <p className="text-muted-foreground font-semibold text-pretty">
                        {t(
                            progress.points.length
                                ? 'noneLately'
                                : skill === 'WRITING'
                                  ? 'noWriting'
                                  : 'noScore',
                            { skill: name },
                        )}
                    </p>
                )}
                {(weak || (start && progress.points.length > 0)) && (
                    <dl className="grid gap-3 border-t pt-4">
                        {start && progress.points.length > 0 && (
                            <Fact name={placement('from')}>
                                <StartText start={start} />
                            </Fact>
                        )}
                        {weak && (
                            <>
                                <Fact name={t('sure')}>
                                    {sureRatio === null
                                        ? t('sureMissing')
                                        : `${percent(sureRatio)}%`}
                                </Fact>
                                <Fact name={t('weakest')}>
                                    <WeakPart weak={weak} />
                                </Fact>
                            </>
                        )}
                    </dl>
                )}
                <div className="mt-auto flex flex-wrap gap-2">
                    {skills.includes(skill) && (
                        <Button
                            asChild
                            variant={
                                weak?.status === 'FOUND' ? 'default' : 'outline'
                            }
                        >
                            <Link
                                href={`/practice?exam=${exam}&skill=${skill}`}
                            >
                                {t('practise', { skill: name })}
                            </Link>
                        </Button>
                    )}
                    {!progress.points.length && (
                        <Button asChild variant="ghost">
                            <Link href="/placement">
                                {placement(start ? 'change' : 'set')}
                            </Link>
                        </Button>
                    )}
                </div>
            </Card>
        </li>
    );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
    <div className="flex flex-wrap items-baseline gap-x-3">
        <dt className="text-muted-foreground w-24 shrink-0 text-sm font-semibold">
            {name}
        </dt>
        <dd className="min-w-0 flex-1 basis-44 font-bold text-pretty">
            {children}
        </dd>
    </div>
);

function WeakPart({ weak }: { weak: NonNullable<SkillProgress['weak']> }) {
    const t = useTranslations('analytics.weak');
    const text = useExamText();
    const part = weak.partCode ? text.part(weak.partCode, false) : '';
    const { status, right, total, moreQuestions, moreAttempts } = weak;
    if (status === 'FOUND') return t('found', { part, right, total });
    if (status === 'NONE') return t('none');
    return moreQuestions
        ? t('moreQuestions', { part, count: moreQuestions })
        : t('moreAttempts', { part, count: moreAttempts });
}

function LastScore({ point, max }: { point: Point; max: number }) {
    const t = useTranslations('analytics.progress');
    const { date } = useExamText();
    return (
        <p className="flex flex-wrap items-baseline gap-x-2 font-semibold">
            <span className="font-heading text-4xl leading-none font-extrabold tabular-nums">
                {point.score.toFixed(1)}
            </span>
            <span className="text-muted-foreground text-sm">
                {t('estimate', { max, date: date(point.submittedAt) })}
            </span>
        </p>
    );
}
