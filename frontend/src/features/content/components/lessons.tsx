'use client';

import { Headphones, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
    IconTile,
    skillLooks,
    useExamText,
} from '@/components/exam/exam-labels';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Workspace } from '@/components/workspace';
import type { Lesson } from '../api/lessons';
import { useLessons } from '../hooks/use-lessons';
import { LessonBadges } from './lesson-labels';

const pageSize = 20;
const statuses: Lesson['status'][] = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];

/** Short lessons for the library, starting with those that are not published yet. */
export function Lessons() {
    const t = useTranslations('content.lessons');
    const topic = useTranslations('practice.library.topic');
    const text = useExamText();
    const filters = useListFilters();
    const { params, page, filter } = filters;
    const status = known(params.get('status'), statuses) ?? 'DRAFT';
    const list = useLessons({ status, page, size: pageSize });
    return (
        <Workspace
            title={t('title')}
            description={t('text')}
            actions={
                <Button asChild>
                    <Link href="/admin/lessons/new">
                        <Plus aria-hidden />
                        {t('new')}
                    </Link>
                </Button>
            }
        >
            <Tabs
                value={status}
                onValueChange={(next) =>
                    filter({ status: next === 'DRAFT' ? undefined : next })
                }
                className="gap-5"
            >
                <TabsList aria-label={t('statusLabel')}>
                    {statuses.map((code) => (
                        <TabsTrigger key={code} value={code}>
                            {t(`status.${code}`)}
                        </TabsTrigger>
                    ))}
                </TabsList>
                <TabsContent value={status} className="grid gap-4">
                    <ListState query={list}>
                        {({ data: lessons }) =>
                            lessons.length ? (
                                <Card
                                    aria-busy={list.isPlaceholderData}
                                    className="block px-5 py-2 transition-opacity aria-busy:opacity-60 md:px-6"
                                >
                                    <ul className="divide-y">
                                        {lessons.map((lesson) => (
                                            <li
                                                key={lesson.id}
                                                className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4"
                                            >
                                                <IconTile
                                                    {...skillLooks.LISTENING}
                                                    icon={Headphones}
                                                />
                                                <div className="min-w-0 flex-1 basis-40">
                                                    <Link
                                                        href={`/admin/lessons/${lesson.id}`}
                                                        className="hover:text-brand-text focus-visible:ring-ring/50 rounded-md text-lg leading-snug font-extrabold break-words outline-none focus-visible:ring-[3px]"
                                                    >
                                                        {lesson.title}
                                                    </Link>
                                                    <p className="text-muted-foreground text-sm font-semibold">
                                                        {[
                                                            lesson.level,
                                                            topic(lesson.topic),
                                                            t('addedOn', {
                                                                date: text.date(
                                                                    lesson.createdAt,
                                                                ),
                                                            }),
                                                        ].join(' · ')}
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap gap-2 max-md:pl-13">
                                                    <LessonBadges
                                                        lesson={lesson}
                                                    />
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </Card>
                            ) : (
                                <Card className="items-center gap-4 px-6 py-12 text-center">
                                    <p className="text-lg font-bold">
                                        {t(`empty.${status}`)}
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
        </Workspace>
    );
}
