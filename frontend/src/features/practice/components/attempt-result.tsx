'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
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
    type Mark,
} from '../utils/marks';
import { countOf, countWords, questionsOf } from '../utils/questions';
import { lookStyles, Numbers } from './question-bar';
import { RetakeButton } from './retake-button';
import { Submitted } from './submitted';

/** What an attempt scored, and the way to each question of it. */
export function AttemptResult({
    id,
    children,
}: {
    id: string;
    /** Shown below the scores. */
    children?: ReactNode;
}) {
    return (
        <Submitted id={id}>
            {(result, paper) => (
                <Marked result={result} paper={paper}>
                    {children}
                </Marked>
            )}
        </Submitted>
    );
}

function Marked({
    result,
    paper,
    children,
}: {
    result: Result;
    paper: Paper;
    children?: ReactNode;
}) {
    const t = useTranslations('practice.result');
    const identity = useTranslations('identity');
    const text = useAttemptText();
    const { sections } = paper;
    const marks = marksOf(result);
    const review = `/attempts/${result.attemptId}/review`;
    const skills = [...new Set(sections.map(({ skill }) => skill))];
    const several = skills.length > 1;
    const scores = result.scores.filter(({ sectionId }) => !sectionId);
    const { missed } = totalOf(result);
    const kinds = new Set(marks.values());
    return (
        <Workspace
            title={paper.title}
            description={[
                paper.examCode,
                text.parts({
                    ...paper,
                    partCodes: sections.map(({ partCode }) => partCode),
                }),
                t('submitted', { when: text.when(result.submittedAt) }),
            ].join(' · ')}
            back={{ href: '/attempts', text: identity('history') }}
        >
            <section
                data-slot="scores"
                aria-label={t('title')}
                className="bg-brand flex items-center gap-5 rounded-3xl p-5 md:gap-8 md:px-8"
            >
                <Bu className="size-24 shrink-0 max-md:hidden" />
                <div className="divide-brand-text/15 grid min-w-0 flex-1 gap-4 divide-y *:not-last:pb-4">
                    {skills.map((skill) => (
                        <SkillScore
                            key={skill}
                            skill={skill}
                            score={scores.find((one) => one.skill === skill)}
                            blank={countOf(
                                sections
                                    .filter((part) => part.skill === skill)
                                    .flatMap(questionsOf)
                                    .filter(
                                        ({ id }) => marks.get(id) === 'blank',
                                    ),
                            )}
                            named={several}
                        />
                    ))}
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
                        marks={marks}
                        hrefOf={(question) =>
                            `${review}?part=${section.partCode}#q-${question}`
                        }
                    />
                ))}
            </Card>

            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                <Legend
                    marks={(['right', 'partly', 'wrong', 'blank'] as const)
                        // Without a mark there is nothing to explain.
                        .filter((mark) => kinds.has(mark))}
                />
                <div className="flex flex-1 flex-wrap gap-3 *:max-sm:w-full sm:flex-row-reverse">
                    <Button asChild>
                        <Link href={missed ? `${review}?show=missed` : review}>
                            {missed
                                ? t('reviewMissed', { count: plain(missed) })
                                : t('review')}
                        </Link>
                    </Button>
                    <RetakeButton id={result.attemptId} label={t('again')} />
                </div>
            </div>
            {scores.some(({ scaledScore }) => scaledScore !== null) && (
                <p className="text-muted-foreground max-w-prose text-sm font-semibold">
                    {t('estimated')}
                </p>
            )}
        </Workspace>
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
    if (!score)
        return (
            <div>
                <h2 className="text-2xl">{t('stored', { skill: name })}</h2>
                <p className="font-semibold">{t('storedText')}</p>
            </div>
        );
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
    marks,
    hrefOf,
}: {
    section: PaperSection;
    name: string;
    result: Result;
    marks: Map<string, Mark>;
    hrefOf: (question: string) => string;
}) {
    const t = useTranslations('practice');
    const score = result.scores.find((one) => one.sectionId === section.id);
    const items = questionsOf(section);
    const written = result.sections
        .find(({ sectionId }) => sectionId === section.id)
        ?.groups.flatMap(({ questions }) => questions)[0]?.text;
    return (
        <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-4 not-first:border-t md:grid-cols-[9rem_minmax(0,1fr)_auto]">
            <h3 className="font-sans text-base font-extrabold">{name}</h3>
            <div className="max-md:order-last max-md:col-span-2">
                {section.skill === 'WRITING' ? (
                    <p className="text-muted-foreground font-semibold">
                        {t('attempt.words', {
                            count: countWords(written ?? ''),
                        })}
                    </p>
                ) : (
                    <Numbers items={items} looks={marks} hrefOf={hrefOf} />
                )}
            </div>
            {section.skill === 'WRITING' ? (
                <Button variant="secondary" size="sm" asChild>
                    <Link href={hrefOf(items[0].id)}>{t('result.read')}</Link>
                </Button>
            ) : (
                score && (
                    <p className="font-extrabold tabular-nums">
                        {t('marks', {
                            marks: `${plain(score.rawScore)}/${plain(score.maxScore)}`,
                        })}
                    </p>
                )
            )}
        </section>
    );
}

function Legend({ marks }: { marks: Exclude<Mark, 'ungraded'>[] }) {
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
