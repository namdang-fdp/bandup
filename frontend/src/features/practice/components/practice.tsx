'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { IconTile, kindLooks, skillLooks } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import {
    exams,
    known,
    Pager,
    SearchBar,
    useListFilters,
} from '@/components/list-filters';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import type { Skill } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { TestSummary } from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import { useAttempts, useTests } from '../hooks/use-attempts';
import { AbandonButton } from './abandon-button';

const pageSize = 20;
/** Speaking cannot be practised. */
const skills: Skill[] = ['LISTENING', 'READING', 'WRITING'];

/** Published tests to choose from, below the attempt that is still open. */
export function Practice() {
    const t = useTranslations('practice');
    return (
        <Workspace title={t('title')}>
            <OpenAttempt />
            <Tests />
        </Workspace>
    );
}

/** Nothing while it loads or fails: the tests below matter more. */
function OpenAttempt() {
    const t = useTranslations('practice');
    const text = useAttemptText();
    const { data } = useAttempts({ status: 'IN_PROGRESS', size: 1 });
    const attempt = data?.data[0];
    if (!attempt) return null;
    const more = data.meta.total - 1;
    return (
        <section className="grid gap-2">
            <div className="bg-brand flex flex-col gap-4 rounded-3xl p-5 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                    <h2 className="font-sans text-lg leading-snug font-extrabold break-words">
                        {t('resumeTitle', { title: attempt.testTitle })}
                    </h2>
                    <p className="text-sm font-semibold">
                        {[
                            attempt.examCode,
                            text.parts(attempt),
                            t('startedAt', {
                                when: text.when(attempt.startedAt),
                            }),
                        ].join(' · ')}
                    </p>
                </div>
                <div className="flex items-center gap-2 md:flex-row-reverse">
                    <Button asChild className="flex-1 md:flex-none">
                        <Link href={`/attempts/${attempt.id}`}>
                            {t('resume')}
                        </Link>
                    </Button>
                    <AbandonButton attempt={attempt} />
                </div>
            </div>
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
        </section>
    );
}

function Tests() {
    const t = useTranslations('practice.list');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const goal = useAccount().profile.targetExam ?? undefined;
    const filters = useListFilters();
    const { params, title, page, filter } = filters;
    const skill = known(params.get('skill'), skills);
    const exam =
        params.get('exam') === 'ALL'
            ? undefined
            : (known(params.get('exam'), exams) ?? goal);
    const list = useTests({
        examCode: exam,
        skill,
        title: title || undefined,
        page,
        size: pageSize,
    });
    const tests = list.data?.data ?? [];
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
            <TabsContent value={skill ?? 'ALL'} className="grid gap-4">
                {list.error ? (
                    <div className="grid justify-items-start gap-3">
                        <FormError>{message(list.error)}</FormError>
                        <Button
                            variant="outline"
                            onClick={() => void list.refetch()}
                        >
                            {content('retry')}
                        </Button>
                    </div>
                ) : list.isPending ? (
                    <Card aria-busy className="gap-5 px-6">
                        {[0, 1, 2].map((row) => (
                            <Skeleton key={row} className="h-12 rounded-2xl" />
                        ))}
                    </Card>
                ) : tests.length ? (
                    <Card
                        aria-busy={list.isPlaceholderData}
                        className="block px-2 py-2 transition-opacity aria-busy:opacity-60 md:px-3"
                    >
                        <ul className="divide-y">
                            {tests.map((test) => (
                                <Row key={test.id} test={test} skill={skill} />
                            ))}
                        </ul>
                    </Card>
                ) : title || skill || page ? (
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
                )}
                <Pager
                    filters={filters}
                    total={list.data?.meta.total ?? 0}
                    size={pageSize}
                />
            </TabsContent>
        </Tabs>
    );
}

function Row({ test, skill }: { test: TestSummary; skill?: Skill }) {
    const t = useTranslations('practice.list');
    const content = useTranslations('content');
    const text = useAttemptText();
    const look =
        test.kind === 'FULL'
            ? kindLooks.FULL
            : (skillLooks[test.skills[0]] ?? kindLooks.PART);
    return (
        <li className="py-1">
            <Link
                href={`/practice/${test.id}${skill ? `?skill=${skill}` : ''}`}
                className="group hover:bg-accent focus-visible:ring-ring/50 flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors outline-none focus-visible:ring-[3px]"
            >
                <IconTile {...look} />
                <span className="min-w-0 flex-1">
                    <span className="block text-lg leading-snug font-extrabold break-words">
                        {test.title}
                    </span>
                    <span className="text-muted-foreground block text-sm font-semibold">
                        {text.scope(test)} ·{' '}
                        {content('view.minutes', {
                            count: Math.round(test.durationSeconds / 60),
                        })}
                    </span>
                </span>
                <span
                    className={cn(
                        buttonVariants({ variant: 'secondary', size: 'sm' }),
                        'max-md:hidden',
                    )}
                >
                    {t('choose')}
                </span>
                <ChevronRight
                    aria-hidden
                    className="text-muted-foreground size-5 shrink-0 md:hidden"
                />
            </Link>
        </li>
    );
}
