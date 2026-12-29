'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { TestCover } from '@/components/covers/test-cover';
import { AboutSelect } from '@/components/exam/test-about';
import { skillLooks } from '@/components/exam/exam-labels';
import {
    exams,
    known,
    Pager,
    SearchBar,
    useListFilters,
} from '@/components/list-filters';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { difficulties, topics, type Skill } from '@/lib/exam/exam-structure';
import type { TestSummary } from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import { useAttempts, useTests } from '../hooks/use-attempts';
import { ListState } from '@/components/list-state';
import { OpenAttempt } from './open-attempt';

/** Fills rows of two and of three. */
const pageSize = 24;
/** Speaking cannot be practised. */
const skills: Skill[] = ['LISTENING', 'READING', 'WRITING'];

/** Published tests to choose from, below the attempt that is still open. */
export function Practice() {
    const t = useTranslations('practice');
    return (
        <Workspace title={t('title')} intro="PRACTICE">
            <Unfinished />
            <Tests />
        </Workspace>
    );
}

/** Nothing while it loads or fails: the tests below matter more. */
function Unfinished() {
    const t = useTranslations('practice');
    const { data } = useAttempts({ status: ['IN_PROGRESS'], size: 1 });
    const attempt = data?.data[0];
    if (!attempt) return null;
    const more = data.meta.total - 1;
    return (
        <div className="grid gap-2">
            <OpenAttempt
                attempt={attempt}
                title={t('resumeTitle', { title: attempt.testTitle ?? '' })}
            />
            {more > 0 && (
                <Button
                    variant="link"
                    asChild
                    className="justify-self-start px-2"
                >
                    <Link href="/attempts?status=IN_PROGRESS">
                        {t('moreOpen', { count: more })}
                    </Link>
                </Button>
            )}
        </div>
    );
}

function Tests() {
    const t = useTranslations('practice.list');
    const content = useTranslations('content');
    const goal = useAccount().profile.targetExam ?? undefined;
    const filters = useListFilters();
    const { params, title, page, filter } = filters;
    const skill = known(params.get('skill'), skills);
    const topic = known(params.get('topic'), topics);
    const difficulty = known(params.get('difficulty'), difficulties);
    const exam =
        params.get('exam') === 'ALL'
            ? undefined
            : (known(params.get('exam'), exams) ?? goal);
    const list = useTests({
        examCode: exam,
        skill,
        topic,
        difficulty,
        title: title || undefined,
        page,
        size: pageSize,
    });
    const showAll = () => filters.clear(goal && { exam: 'ALL' });
    return (
        <Tabs
            value={skill ?? 'ALL'}
            onValueChange={(next) =>
                filter({ skill: next === 'ALL' ? undefined : next })
            }
            className="gap-5"
        >
            <div className="flex flex-wrap-reverse items-center justify-between gap-3">
                <TabsList aria-label={t('skill')}>
                    <TabsTrigger value="ALL">{content('list.all')}</TabsTrigger>
                    {skills.map((code) => {
                        const { icon: Icon } = skillLooks[code];
                        return (
                            <TabsTrigger key={code} value={code}>
                                <Icon aria-hidden className="max-md:hidden" />
                                {content(`skill.${code}`)}
                            </TabsTrigger>
                        );
                    })}
                </TabsList>
                <SearchBar filters={filters} exam={exam} defaultExam={goal} />
            </div>
            <div className="flex flex-wrap gap-3">
                <AboutSelect
                    name="topic"
                    aria-label={content('field.topic')}
                    className="bg-card"
                    value={topic}
                    none={t('anyTopic')}
                    onChange={(next) => filter({ topic: next })}
                />
                <AboutSelect
                    name="difficulty"
                    aria-label={content('field.difficulty')}
                    className="bg-card"
                    value={difficulty}
                    none={t('anyDifficulty')}
                    onChange={(next) => filter({ difficulty: next })}
                />
            </div>
            <TabsContent value={skill ?? 'ALL'} className="grid gap-4">
                <ListState query={list}>
                    {({ data: tests }) =>
                        tests.length ? (
                            <ul
                                aria-busy={list.isPlaceholderData}
                                className="grid gap-5 transition-opacity aria-busy:opacity-60 sm:grid-cols-2 xl:grid-cols-3"
                            >
                                {tests.map((test) => (
                                    <li key={test.id} className="min-w-0">
                                        <TestCard
                                            test={test}
                                            href={`/practice/${test.id}${skill ? `?skill=${skill}` : ''}`}
                                        />
                                    </li>
                                ))}
                            </ul>
                        ) : title || skill || topic || difficulty || page ? (
                            <Card className="items-center gap-4 px-6 py-12 text-center">
                                <p className="text-lg font-bold">
                                    {content('list.noMatch')}
                                </p>
                                <Button variant="outline" onClick={showAll}>
                                    {content('list.clear')}
                                </Button>
                            </Card>
                        ) : exam ? (
                            <Card className="items-center gap-4 px-6 py-12 text-center">
                                <p className="text-lg font-bold">
                                    {t('noExam', { exam })}
                                </p>
                                <Button variant="outline" onClick={showAll}>
                                    {t('allExams')}
                                </Button>
                            </Card>
                        ) : (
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
                            </Card>
                        )
                    }
                </ListState>
                <Pager
                    filters={filters}
                    total={list.data?.meta.total ?? 0}
                    size={pageSize}
                />
            </TabsContent>
        </Tabs>
    );
}

/** One test to choose, with its cover. */
export function TestCard({ test, href }: { test: TestSummary; href: string }) {
    const content = useTranslations('content');
    const text = useAttemptText();
    return (
        <Link
            href={href}
            className="group focus-visible:ring-ring/50 bg-card flex h-full flex-col overflow-hidden rounded-3xl shadow-sm transition-shadow outline-none hover:shadow-lg focus-visible:ring-[3px]"
        >
            <span className="relative block aspect-video overflow-hidden">
                <TestCover test={test} />
            </span>
            <span className="grid gap-1 px-5 pt-4 pb-5">
                <span className="group-hover:text-brand-text text-lg leading-snug font-extrabold break-words">
                    {test.title}
                </span>
                <span className="text-muted-foreground text-sm font-semibold">
                    {text.scope(test)} ·{' '}
                    {content('view.minutes', {
                        count: Math.round(test.durationSeconds / 60),
                    })}
                    {test.topic && ` · ${content(`topic.${test.topic}`)}`}
                    {test.difficulty &&
                        ` · ${content(`difficulty.${test.difficulty}`)}`}
                    {test.aiGenerated && ` · ${content('source.AI_GENERATED')}`}
                </span>
            </span>
        </Link>
    );
}
