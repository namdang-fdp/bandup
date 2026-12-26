'use client';

import { MessageSquareWarning } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Bu } from '@/components/bu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type {
    AttemptResult as Result,
    Paper,
    PaperSection,
    Score,
} from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import {
    formatScore,
    marksOf,
    plain,
    totalOf,
    writingScore,
    type Mark,
} from '../utils/marks';
import { essaysOf, stateOf } from '../utils/gradings';
import { countOf, countWords, questionsOf } from '../utils/questions';
import { EssayGrading, Grade, GradingNews, GradingUses } from './essay-grading';
import { lookStyles, Numbers } from './question-bar';
import { ReportDialog, type About } from './report-dialog';
import { RetakeButton } from './retake-button';
import { Submitted } from './submitted';

/** What an attempt scored, and the way to each question of it. */
export function AttemptResult({
    id,
    below,
    children,
}: {
    id: string;
    /** Shown last, for the test this was an attempt at. */
    below?: (testId: string) => ReactNode;
    /** Shown below the scores. */
    children?: ReactNode;
}) {
    return (
        <Submitted id={id}>
            {(result, paper, _renew, offline) => (
                <Marked
                    result={result}
                    paper={paper}
                    offline={offline}
                    below={below}
                >
                    {children}
                </Marked>
            )}
        </Submitted>
    );
}

function Marked({
    result,
    paper,
    offline,
    below,
    children,
}: {
    result: Result;
    paper: Paper;
    offline: boolean;
    below?: (testId: string) => ReactNode;
    children?: ReactNode;
}) {
    const t = useTranslations('practice.result');
    const identity = useTranslations('identity');
    const grading = useTranslations('practice.grading');
    const content = useTranslations('content');
    const text = useAttemptText();
    const { sections } = paper;
    const marks = marksOf(result);
    const review = `/attempts/${result.attemptId}/review`;
    const skills = [...new Set(sections.map(({ skill }) => skill))];
    const several = skills.length > 1;
    const scores = result.scores.filter(({ sectionId }) => !sectionId);
    const { missed } = totalOf(result);
    const [reporting, report] = useState<About | null>(null);
    const kinds = new Set(marks.values());
    const writing = skills.includes('WRITING');
    const byAi = essaysOf(result).some(
        (essay) => !['off', 'refused'].includes(stateOf(essay)),
    );
    return (
        <Workspace
            title={paper.title}
            description={[
                paper.examCode,
                text.parts({
                    ...paper,
                    partCodes: sections.map(({ partCode }) => partCode),
                }),
                paper.aiGenerated && content('source.AI_GENERATED'),
                t('submitted', { when: text.when(result.submittedAt) }),
            ]
                .filter(Boolean)
                .join(' · ')}
            back={{ href: '/attempts', text: identity('history') }}
        >
            <section
                data-slot="scores"
                aria-label={t('title')}
                className="bg-brand flex items-center gap-5 rounded-3xl p-5 md:gap-8 md:px-8"
            >
                <Bu className="size-24 shrink-0 max-md:hidden" />
                <div className="divide-brand-text/15 grid min-w-0 flex-1 gap-4 divide-y *:not-last:pb-4">
                    {skills.map((skill) =>
                        skill === 'WRITING' ? (
                            <WritingScore
                                key={skill}
                                result={result}
                                score={scores.find(
                                    (one) => one.skill === skill,
                                )}
                            />
                        ) : (
                            <SkillScore
                                key={skill}
                                skill={skill}
                                score={scores.find(
                                    (one) => one.skill === skill,
                                )}
                                blank={countOf(
                                    sections
                                        .filter((part) => part.skill === skill)
                                        .flatMap(questionsOf)
                                        .filter(
                                            ({ id }) =>
                                                marks.get(id) === 'blank',
                                        ),
                                )}
                                named={several}
                            />
                        ),
                    )}
                </div>
            </section>

            {children}

            <Card className="gap-0 px-5 py-1 md:px-7">
                {sections.map((section) => (
                    <PartRow
                        key={section.id}
                        section={section}
                        name={text.part(section.partCode, several)}
                        result={result}
                        offline={offline}
                        marks={marks}
                        hrefOf={(question) =>
                            `${review}?part=${section.partCode}#q-${question}`
                        }
                    />
                ))}
            </Card>
            {writing && (
                <>
                    <GradingUses result={result} />
                    <GradingNews result={result} />
                </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                <Legend
                    marks={(['right', 'partly', 'wrong', 'blank'] as const)
                        // Without a mark there is nothing to explain.
                        .filter((mark) => kinds.has(mark))}
                />
                <div className="flex flex-1 flex-wrap gap-3 *:max-sm:w-full sm:flex-row-reverse">
                    {/* Every essay has its own way in above. */}
                    {(several || !writing) && (
                        <Button asChild>
                            <Link
                                href={missed ? `${review}?show=missed` : review}
                            >
                                {missed
                                    ? t('reviewMissed', {
                                          count: plain(missed),
                                      })
                                    : t('review')}
                            </Link>
                        </Button>
                    )}
                    <RetakeButton id={result.attemptId} label={t('again')} />
                </div>
            </div>
            {scores.some(
                ({ scaledScore, skill }) =>
                    scaledScore !== null && skill !== 'WRITING',
            ) && (
                <p className="text-muted-foreground max-w-prose text-sm font-semibold">
                    {t('estimated')}
                </p>
            )}
            {byAi && (
                <p className="text-muted-foreground max-w-prose text-sm font-semibold">
                    {grading('disclaimer')}
                </p>
            )}
            <Button
                variant="ghost"
                onClick={() => report({})}
                className="text-muted-foreground -ml-3 justify-self-start px-3"
            >
                <MessageSquareWarning aria-hidden="true" />
                {t('report')}
            </Button>
            <ReportDialog
                submitted
                attemptId={result.attemptId}
                about={reporting}
                onClose={() => report(null)}
            />
            {below?.(result.testId)}
        </Workspace>
    );
}

/** Writing has a grade and no right answers. */
function WritingScore({ result, score }: { result: Result; score?: Score }) {
    const t = useTranslations('practice.grading.hero');
    const stored = useTranslations('practice.result');
    const skill = useTranslations('content')('skill.WRITING');
    const text = useAttemptText();
    const parts = result.sections.filter((part) => part.skill === 'WRITING');
    const essays = essaysOf(result);
    const states = essays.map(stateOf);
    const done = states.filter((state) => state === 'graded').length;
    const unsupported = parts.find((part) =>
        part.groups.some(({ questions }) =>
            questions.some(
                (essay) =>
                    stateOf(essay) === 'refused' &&
                    essay.gradingRefusal === 'GRADING_NOT_SUPPORTED',
            ),
        ),
    );
    const name = (part: Result['sections'][number]) =>
        text.part(part.partCode, false);
    const [title, line] = score
        ? [t('done'), t(parts.length > 1 ? 'weights' : 'doneText')]
        : states.includes('waiting')
          ? [t('waiting'), t('waitingText')]
          : done
            ? [
                  t('some', { done, total: essays.length }),
                  unsupported
                      ? t('partOnly', { part: name(unsupported) })
                      : t('someText'),
              ]
            : states.some((state) => ['ask', 'failed'].includes(state))
              ? [t('submitted'), t('submittedText')]
              : [stored('stored', { skill }), stored('storedText')];
    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="min-w-0 flex-1 basis-56">
                <h2 className="text-2xl md:text-3xl">{title}</h2>
                <p className="font-semibold">{line}</p>
            </div>
            {score && (
                <div className="font-bold md:text-right">
                    <Grade value={writingScore(score)} className="text-5xl" />
                    {t('score', {
                        name: parts.length > 1 ? skill : name(parts[0]),
                    })}
                </div>
            )}
        </div>
    );
}

function SkillScore({
    skill,
    score,
    blank,
    named,
}: {
    skill: Score['skill'];
    /** Missing when nobody graded this skill. */
    score?: Score;
    blank: number;
    named: boolean;
}) {
    const t = useTranslations('practice.result');
    const name = useTranslations('content')(`skill.${skill}`);
    if (!score) return null;
    const { rawScore, maxScore } = score;
    const wrong = maxScore - rawScore - blank;
    const counts = { right: plain(rawScore), total: plain(maxScore) };
    const scaled = formatScore(score);
    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="min-w-0 flex-1 basis-56">
                <h2 className="text-2xl md:text-3xl">
                    {named
                        ? t('rightOf', { skill: name, ...counts })
                        : t('right', counts)}
                </h2>
                <p className="font-semibold">
                    {[
                        wrong > 0 && t('wrong', { count: plain(wrong) }),
                        blank > 0 && t('blank', { count: blank }),
                    ]
                        .filter(Boolean)
                        .join(', ') || t('allRight')}
                </p>
            </div>
            {scaled && (
                <p className="font-bold md:text-right">
                    <span className="font-heading block text-5xl leading-none font-extrabold tabular-nums">
                        {scaled}
                    </span>
                    {t('scaled', { skill: name })}
                </p>
            )}
        </div>
    );
}

function PartRow({
    section,
    name,
    result,
    offline,
    marks,
    hrefOf,
}: {
    section: PaperSection;
    name: string;
    result: Result;
    offline: boolean;
    marks: Map<string, Mark>;
    hrefOf: (question: string) => string;
}) {
    const t = useTranslations('practice');
    const score = result.scores.find((one) => one.sectionId === section.id);
    const items = questionsOf(section);
    if (section.skill === 'WRITING')
        return <EssayRow {...{ section, name, result, offline, hrefOf }} />;
    return (
        <section className={cn(row, 'md:grid-cols-[9rem_minmax(0,1fr)_auto]')}>
            <h3 className="font-sans text-base font-extrabold">{name}</h3>
            <div className="max-md:order-last max-md:col-span-2">
                <Numbers items={items} looks={marks} hrefOf={hrefOf} />
            </div>
            {score && (
                <p className="font-extrabold tabular-nums">
                    {t('marks', {
                        marks: `${plain(score.rawScore)}/${plain(score.maxScore)}`,
                    })}
                </p>
            )}
        </section>
    );
}

const row =
    'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-4 not-first:border-t';

function EssayRow({
    section,
    name,
    result,
    offline,
    hrefOf,
}: {
    section: PaperSection;
    name: string;
    result: Result;
    offline: boolean;
    hrefOf: (question: string) => string;
}) {
    const t = useTranslations('practice');
    const type = useTranslations('content.type');
    const [{ id, group }] = questionsOf(section);
    const essay = essaysOf(result).find(({ questionId }) => questionId === id)!;
    const graded = stateOf(essay) === 'graded';
    const words = t('attempt.words', { count: countWords(essay.text ?? '') });
    return (
        <section className={cn(row, 'md:grid-cols-[9rem_minmax(0,1fr)_auto]')}>
            <h3 className="font-sans text-base font-extrabold">{name}</h3>
            <p className="text-muted-foreground text-right font-semibold md:text-left">
                {`${type(group.questionType)} · ${words}`}
            </p>
            <EssayGrading result={result} question={essay} offline={offline}>
                <Button variant={graded ? 'default' : 'secondary'} asChild>
                    <Link href={hrefOf(id)}>
                        {t(graded ? 'grading.feedback' : 'result.read')}
                    </Link>
                </Button>
            </EssayGrading>
        </section>
    );
}

function Legend({ marks }: { marks: Exclude<Mark, 'ungraded' | 'graded'>[] }) {
    const t = useTranslations('practice.result.legend');
    if (!marks.length) return null;
    return (
        <ul className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold">
            {marks.map((mark) => (
                <li key={mark} className="flex items-center gap-2">
                    <span
                        aria-hidden="true"
                        className={cn(
                            'grid size-6 place-items-center rounded-[7px] border-2 text-xs font-extrabold',
                            lookStyles[mark],
                        )}
                    >
                        {mark !== 'blank' && 1}
                    </span>
                    {t(mark)}
                </li>
            ))}
        </ul>
    );
}
