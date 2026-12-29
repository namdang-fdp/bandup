'use client';

import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { IconTile, kindLooks, skillLooks } from '@/components/exam/exam-labels';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import type { Skill } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type { AttemptStatus, AttemptSummary } from '../api/attempts';
import { useAttemptText } from '../hooks/use-attempt-text';
import { useAttempts } from '../hooks/use-attempts';
import { periodOf } from '../utils/periods';
import { openHref, resultHref } from '../utils/attempt-links';
import { scopeOf } from '../utils/scope';
import { AbandonButton } from './abandon-button';
import { AttemptScores } from './attempt-scores';
import { ListState } from '@/components/list-state';

const pageSize = 20;
/** Writing keeps an attempt at SUBMITTED. */
const statuses: AttemptStatus[] = ['IN_PROGRESS', 'GRADED', 'SUBMITTED'];
const skills: Skill[] = ['LISTENING', 'READING', 'WRITING'];

/** Every attempt of the learner, newest first. */
export function AttemptHistory() {
    const t = useTranslations('practice.history');
    const identity = useTranslations('identity');
    const practice = useTranslations('practice');
    const content = useTranslations('content');
    const filters = useListFilters();
    const { params, page, filter } = filters;
    const status = known(params.get('status'), statuses);
    const skill = known(params.get('skill'), skills);
    const list = useAttempts({
        status: status && [status],
        skill,
        page,
        size: pageSize,
    });
    const filtered = status || skill || page;
    return (
        <Workspace title={identity('history')}>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Segments<AttemptStatus | 'ALL'>
                    label={content('list.status')}
                    value={status ?? 'ALL'}
                    onChange={(next) =>
                        filter({ status: next === 'ALL' ? undefined : next })
                    }
                    items={[
                        { value: 'ALL', text: content('list.all') },
                        ...statuses.map((value) => ({
                            value,
                            text: t(`status.${value as 'GRADED'}`),
                        })),
                    ]}
                />
                <Segments<Skill | 'ALL'>
                    label={practice('list.skill')}
                    value={skill ?? 'ALL'}
                    onChange={(next) =>
                        filter({ skill: next === 'ALL' ? undefined : next })
                    }
                    items={[
                        { value: 'ALL', text: t('allSkills') },
                        ...skills.map((value) => ({
                            value,
                            text: content(`skill.${value}`),
                        })),
                    ]}
                />
            </div>
            <ListState query={list}>
                {({ data, meta }) =>
                    data.length ? (
                        <div
                            aria-busy={list.isPlaceholderData}
                            className="grid grid-cols-[minmax(0,1fr)] gap-6 transition-opacity aria-busy:opacity-60"
                        >
                            <Periods attempts={data} />
                            <Pager
                                filters={filters}
                                total={meta.total}
                                size={pageSize}
                            />
                        </div>
                    ) : filtered ? (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">{t('noMatch')}</p>
                            <Button
                                variant="outline"
                                onClick={() => filters.clear()}
                            >
                                {content('list.clear')}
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
                            <Button asChild>
                                <Link href="/practice">
                                    {practice('title')}
                                </Link>
                            </Button>
                        </Card>
                    )
                }
            </ListState>
        </Workspace>
    );
}

function Periods({ attempts }: { attempts: AttemptSummary[] }) {
    const t = useTranslations('practice.history');
    const locale = useLocale();
    const month = (period: string) => {
        const name = new Date(`${period}-01T00:00`).toLocaleDateString(locale, {
            month: 'long',
            year: 'numeric',
        });
        return name[0].toUpperCase() + name.slice(1);
    };
    // Not Map.groupBy: Safari has it from 17.4 on only.
    const periods = new Map<string, AttemptSummary[]>();
    for (const attempt of attempts) {
        const period = periodOf(attempt.startedAt);
        periods.set(period, [...(periods.get(period) ?? []), attempt]);
    }
    return [...periods].map(([period, own]) => (
        <section key={period} className="grid gap-3">
            <h2 className="font-sans text-lg font-extrabold">
                {period === 'today' || period === 'week'
                    ? t(period)
                    : month(period)}
            </h2>
            <Card className="block px-2 py-2 md:px-3">
                <ul className="divide-y">
                    {own.map((attempt) => (
                        <AttemptRow
                            key={attempt.id}
                            attempt={attempt}
                            today={period === 'today'}
                        />
                    ))}
                </ul>
            </Card>
        </section>
    ));
}

const badges: Partial<Record<AttemptStatus, string>> = {
    IN_PROGRESS: 'bg-info-soft text-info',
    ABANDONED: 'bg-muted text-muted-foreground',
};

export function AttemptRow({
    attempt,
    today,
}: {
    attempt: AttemptSummary;
    today: boolean;
}) {
    const t = useTranslations('practice.history');
    const practice = useTranslations('practice');
    const exam = useTranslations('mockExam');
    const text = useAttemptText();
    const { examCode, partCodes, status, startedAt, scores, mode } = attempt;
    const scope = scopeOf(examCode, partCodes);
    const look =
        scope.length === 1 ? skillLooks[scope[0].skill] : kindLooks.FULL;
    const open = status === 'IN_PROGRESS';
    const badge = badges[status];
    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-3 py-4">
            <IconTile {...look} />
            <div className="min-w-0 flex-1 basis-48">
                <p className="text-lg leading-snug font-extrabold break-words">
                    {attempt.testTitle ?? practice('removed.title')}
                </p>
                <p className="text-muted-foreground text-sm font-semibold">
                    {[
                        mode === 'MOCK_EXAM' && exam('title'),
                        examCode,
                        text.parts(attempt),
                        today ? text.time(startedAt) : text.date(startedAt),
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
            </div>
            <div className="flex items-center gap-3 max-md:w-full max-md:justify-between max-md:pl-13">
                {badge ? (
                    <span
                        className={cn(
                            'rounded-full px-3 py-1 text-sm font-bold',
                            badge,
                            // The button says the same, and a phone has no room for both.
                            open && 'max-sm:hidden',
                        )}
                    >
                        {t(`status.${status as 'ABANDONED'}`)}
                    </span>
                ) : (
                    <div className="text-sm font-extrabold tabular-nums md:text-right">
                        <AttemptScores attempt={attempt} detailed />
                        {scores.length > 0 && status !== 'GRADED' && (
                            <span className="text-muted-foreground block font-semibold">
                                {practice('notGradedSkill')}
                            </span>
                        )}
                    </div>
                )}
                {open && (
                    <span className="-mr-2">
                        <AbandonButton attempt={attempt} />
                    </span>
                )}
                {status !== 'ABANDONED' && (
                    <Button variant="secondary" size="sm" asChild>
                        <Link
                            href={
                                open ? openHref(attempt) : resultHref(attempt)
                            }
                        >
                            {open ? practice('resume') : t('look')}
                        </Link>
                    </Button>
                )}
            </div>
        </li>
    );
}
