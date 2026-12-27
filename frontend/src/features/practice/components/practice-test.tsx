'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Thumbnail } from '@/components/covers/drawing';
import { TestCover } from '@/components/covers/test-cover';
import { IconTile, skillLooks } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { Markdown } from '@/components/markdown';
import { OpenPage } from '@/components/open-page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Switch } from '@/components/ui/switch';
import { Workspace } from '@/components/workspace';
import { useOpen } from '@/lib/control/use-pulse';
import { ApiError } from '@/lib/api/errors';
import {
    minutesOf,
    minWords,
    typesOf,
    type Skill,
} from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { AttemptSummary, TestOverview } from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import { useAttempts, useStart, useTest } from '../hooks/use-attempts';
import { resultHref } from '../utils/attempt-links';
import { scopeOf } from '../utils/scope';
import { AttemptScores } from './attempt-scores';
import { OpenAttempt } from './open-attempt';

/** Choosing the parts of one test, and whether a clock runs. */
export function PracticeTest({
    id,
    children,
}: {
    id: string;
    /** Shown below everything else. */
    children?: ReactNode;
}) {
    const t = useTranslations('practice');
    const test = useTest(id);
    return (
        <OpenPage query={test} back={{ href: '/practice', text: t('title') }}>
            {(data) => (
                <Parts key={data.id} test={data}>
                    {children}
                </Parts>
            )}
        </OpenPage>
    );
}

function Parts({
    test,
    children,
}: {
    test: TestOverview;
    children?: ReactNode;
}) {
    const t = useTranslations('practice');
    const content = useTranslations('content');
    const exam = useTranslations('mockExam');
    const text = useAttemptText();
    const message = useErrorMessage();
    const wanted = useSearchParams().get('skill');
    const start = useStart();
    // Speaking has a room of its own.
    const sections = test.sections.filter(({ skill }) => skill !== 'SPEAKING');
    const talks = useOpen('SPEAKING_ROOM');
    const sitsExams = useOpen('MOCK_EXAM');
    const speaking = talks && sections.length < test.sections.length;
    const skills = [...new Set(sections.map(({ skill }) => skill))];
    const [chosen, choose] = useState(() => {
        const first = skills.find((skill) => skill === wanted) ?? skills[0];
        return new Set(
            sections.filter(({ skill }) => skill === first).map(({ id }) => id),
        );
    });
    const earlier = useAttempts({ testId: test.id, size: 20 }).data?.data ?? [];
    const open = earlier.find(({ status }) => status === 'IN_PROGRESS');
    const [timed, setTimed] = useState(false);

    const seconds = (section: (typeof sections)[number]) =>
        section.durationSeconds ??
        minutesOf(test.examCode, section.partCode) * 60;
    const minutes = (section: (typeof sections)[number]) =>
        content('view.minutes', { count: Math.round(seconds(section) / 60) });
    const taken = sections.filter(({ id }) => chosen.has(id));
    const limit = taken.reduce((sum, section) => sum + seconds(section), 0);
    const writing = taken.filter(({ skill }) => skill === 'WRITING').length;
    const questions = taken
        .filter(({ skill }) => skill !== 'WRITING')
        .reduce((sum, { questionCount }) => sum + questionCount, 0);
    const scope = scopeOf(
        test.examCode,
        taken.map(({ partCode }) => partCode),
    );
    const scaled = scope.filter(
        ({ skill, whole }) =>
            whole && skill !== 'WRITING' && test.kind !== 'PART',
    );

    function toggle(ids: string[], on: boolean) {
        const next = new Set(chosen);
        for (const id of ids) {
            if (on) next.add(id);
            else next.delete(id);
        }
        choose(next);
    }
    const wordsOf = (partCode: string) =>
        minWords(typesOf(test.examCode, partCode)[0]);
    const closed =
        start.error instanceof ApiError && start.error.code === 'TEST_NOT_OPEN';
    const action = (
        <div className="grid gap-3">
            <FormError>{start.error && message(start.error)}</FormError>
            {closed ? (
                <Button asChild size="lg">
                    <Link href="/practice">{t('start.others')}</Link>
                </Button>
            ) : (
                <MorphButton
                    size="lg"
                    className="w-full"
                    disabled={!taken.length}
                    // The next page is still loading after the attempt exists.
                    phase={start.isPending || start.isSuccess ? 'busy' : 'idle'}
                    busyLabel={t('start.starting')}
                    onClick={() =>
                        start.mutate({
                            testId: test.id,
                            sectionIds: taken.map(({ id }) => id),
                            ...(timed && {
                                // The API takes a minute or more.
                                timeLimitSeconds: Math.max(60, limit),
                            }),
                        })
                    }
                >
                    {t('start.start')}
                </MorphButton>
            )}
        </div>
    );
    return (
        <Workspace
            title={test.title}
            description={`${text.scope({ ...test, partCode: test.kind === 'PART' ? test.sections[0]?.partCode : undefined })} · ${content('view.minutes', { count: Math.round(test.durationSeconds / 60) })}${test.aiGenerated ? ` · ${content('source.AI_GENERATED')}` : ''}`}
            back={{ href: '/practice', text: t('title') }}
            cover={
                <Thumbnail>
                    <TestCover
                        test={{
                            ...test,
                            skills: [
                                ...new Set(
                                    test.sections.map(({ skill }) => skill),
                                ),
                            ],
                        }}
                    />
                </Thumbnail>
            }
        >
            {open && <OpenAttempt attempt={open} title={t('start.open')} />}
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
                <Card className="gap-0 px-5 py-2 md:px-7">
                    {test.description?.trim() && (
                        <Markdown className="border-b py-4">
                            {test.description}
                        </Markdown>
                    )}
                    {!skills.length && (
                        <p className="py-6 font-semibold">
                            {t('start.onlySpeaking')}
                        </p>
                    )}
                    {skills.map((skill) => {
                        const own = sections.filter((s) => s.skill === skill);
                        const all = own.every(({ id }) => chosen.has(id));
                        const name = content(`skill.${skill}`);
                        return (
                            <section
                                key={skill}
                                className="py-5 not-first:border-t"
                            >
                                <div className="mb-1 flex items-center gap-4">
                                    <IconTile {...skillLooks[skill as Skill]} />
                                    <h2 className="flex-1 text-2xl">{name}</h2>
                                    <Button
                                        variant="link"
                                        className="-mr-2 px-2 text-sm"
                                        aria-label={t(
                                            all
                                                ? 'start.noneOf'
                                                : 'start.allOf',
                                            { skill: name },
                                        )}
                                        onClick={() =>
                                            toggle(
                                                own.map(({ id }) => id),
                                                !all,
                                            )
                                        }
                                    >
                                        {t(all ? 'start.none' : 'start.all')}
                                    </Button>
                                </div>
                                {own.map((section) => {
                                    const words = wordsOf(section.partCode);
                                    return (
                                        <Label
                                            key={section.id}
                                            className="hover:bg-accent -mx-3 min-h-12 cursor-pointer gap-3 rounded-2xl px-3 py-2 text-base leading-normal font-medium transition-colors select-auto"
                                        >
                                            <Checkbox
                                                checked={chosen.has(section.id)}
                                                onCheckedChange={(on) =>
                                                    toggle(
                                                        [section.id],
                                                        on === true,
                                                    )
                                                }
                                                aria-label={text.part(
                                                    section.partCode,
                                                )}
                                                className="size-6 rounded-lg border-2"
                                            />
                                            <span className="min-w-0 flex-1 font-bold break-words">
                                                {text.part(
                                                    section.partCode,
                                                    false,
                                                )}
                                                {section.title &&
                                                    `: ${section.title}`}
                                            </span>
                                            <span className="text-muted-foreground shrink-0 text-right text-sm font-semibold tabular-nums">
                                                {words
                                                    ? t('start.words', {
                                                          count: words,
                                                      })
                                                    : t('start.questions', {
                                                          count: section.questionCount,
                                                      })}
                                                {` · ${minutes(section)}`}
                                            </span>
                                        </Label>
                                    );
                                })}
                            </section>
                        );
                    })}
                </Card>
                <div className="grid gap-5">
                    {skills.length > 0 && (
                        <Card className="gap-4 px-5 py-5">
                            <div aria-live="polite">
                                <h2 className="font-sans text-lg leading-snug font-extrabold">
                                    {taken.length
                                        ? text.parts({
                                              ...test,
                                              partCodes: taken.map(
                                                  ({ partCode }) => partCode,
                                              ),
                                          })
                                        : t('start.nothing')}
                                </h2>
                                <p className="text-muted-foreground text-sm font-semibold">
                                    {taken.length
                                        ? [
                                              questions &&
                                                  t('start.questions', {
                                                      count: questions,
                                                  }),
                                              writing &&
                                                  t('start.tasks', {
                                                      count: writing,
                                                  }),
                                          ]
                                              .filter(Boolean)
                                              .join(' · ')
                                        : t('start.choose')}
                                </p>
                            </div>
                            <Label className="min-h-11 cursor-pointer gap-4 border-t pt-4 text-base leading-normal font-medium select-auto">
                                <span className="flex-1">
                                    <span className="block font-extrabold">
                                        {t('start.timer')}
                                    </span>
                                    <span className="text-muted-foreground block text-sm font-semibold">
                                        {t('start.timerText', {
                                            minutes: Math.round(limit / 60),
                                        })}
                                    </span>
                                </span>
                                <Switch
                                    checked={timed}
                                    onCheckedChange={setTimed}
                                    aria-label={t('start.timer')}
                                />
                            </Label>
                            <div className="max-lg:hidden">{action}</div>
                            {taken.length > 0 && (
                                <div className="text-muted-foreground grid gap-1 text-sm text-pretty">
                                    {questions > 0 && (
                                        <p>
                                            {scaled.length
                                                ? t('start.scaled', {
                                                      skills: scaled
                                                          .map(({ skill }) =>
                                                              content(
                                                                  `skill.${skill}`,
                                                              ),
                                                          )
                                                          .join(', '),
                                                  })
                                                : t(
                                                      test.kind === 'PART'
                                                          ? 'start.onlyRaw'
                                                          : 'start.raw',
                                                  )}
                                        </p>
                                    )}
                                    {writing > 0 && <p>{t('start.writing')}</p>}
                                </div>
                            )}
                        </Card>
                    )}
                    {speaking && (
                        <Card className="gap-3 px-5 py-5">
                            <div className="flex items-center gap-3">
                                <IconTile {...skillLooks.SPEAKING} />
                                <h2 className="font-sans text-lg leading-snug font-extrabold">
                                    {t('start.speaking')}
                                </h2>
                            </div>
                            <p className="text-muted-foreground font-medium">
                                {t('start.speakingText')}
                            </p>
                            <Button variant="outline" asChild>
                                <Link href={`/speaking/new?test=${test.id}`}>
                                    {t('start.speakingOpen')}
                                </Link>
                            </Button>
                        </Card>
                    )}
                    {sitsExams && test.kind === 'FULL' && (
                        <Card className="gap-3 px-5 py-5">
                            <h2 className="font-sans text-lg leading-snug font-extrabold">
                                {exam('offer.title')}
                            </h2>
                            <p className="text-muted-foreground font-medium">
                                {exam('offer.text')}
                            </p>
                            <Button variant="outline" asChild>
                                <Link href={`/mock-exams/tests/${test.id}`}>
                                    {exam('offer.open')}
                                </Link>
                            </Button>
                        </Card>
                    )}
                    <Earlier attempts={earlier} />
                </div>
            </div>
            {skills.length > 0 && (
                <div className="bg-background/95 sticky bottom-0 z-10 -mx-4 px-4 py-3 md:-mx-8 md:px-8 lg:hidden">
                    {action}
                </div>
            )}
            {children}
        </Workspace>
    );
}

/** The newest five that were submitted. */
function Earlier({ attempts }: { attempts: AttemptSummary[] }) {
    const t = useTranslations('practice');
    const text = useAttemptText();
    const done = attempts.filter(({ submittedAt }) => submittedAt).slice(0, 5);
    if (!done.length) return null;
    return (
        <Card className="gap-2 px-5 py-5">
            <h2 className="font-sans text-lg font-extrabold">
                {t('start.before')}
            </h2>
            <ul className="-mx-3">
                {done.map((attempt) => (
                    <li key={attempt.id}>
                        <Link
                            href={resultHref(attempt)}
                            className="hover:bg-accent focus-visible:ring-ring/50 flex min-h-12 items-center gap-3 rounded-2xl px-3 py-2 transition-colors outline-none focus-visible:ring-[3px]"
                        >
                            <span className="min-w-0 flex-1">
                                <span className="block font-bold">
                                    {text.parts(attempt)}
                                </span>
                                <span className="text-muted-foreground block text-sm font-semibold">
                                    {text.when(attempt.submittedAt!)}
                                </span>
                            </span>
                            <span className="shrink-0 text-right text-sm font-extrabold tabular-nums">
                                <AttemptScores attempt={attempt} />
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
