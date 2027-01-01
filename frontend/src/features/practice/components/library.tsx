'use client';

import { useTranslations } from 'next-intl';
import { exams, known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { ClipFilter } from '../api/library';
import { useLibrary } from '../hooks/use-library';
import { ClipCard, subjects, useTopicName } from './clip-card';
import { LibraryShelves } from './library-shelves';

/** Fills rows of two and of three. */
const pageSize = 24;
/** Those to filter by. shortcut: kinds of lesson by hand, add one with its first lesson. */
const filledTopics = ['IDIOM', 'GRAMMAR', ...subjects] as const;
/** Left out of the list. shortcut: by hand, take one out with its first clip. */
const emptyTopics: readonly string[] = ['ENVIRONMENT', 'FAMILY'];
const levels = ['A2', 'B1', 'B2', 'C1'] as const;
/** One part of the bar of filters. */
const filterLook =
    'h-full! rounded-none border-0 bg-transparent py-0 shadow-none first:rounded-l-full last:rounded-r-full focus-visible:ring-[3px]';

/** Short lessons and the listening parts of tests, to practise sentence by sentence. */
export function Library() {
    const t = useTranslations('practice.library');
    const topicName = useTopicName();
    const filters = useListFilters();
    const { params, page, filter } = filters;
    const topic = known(params.get('topic'), filledTopics);
    // One choice is a topic or an exam, not both.
    const source = topic ? undefined : known(params.get('source'), exams);
    // Parts of tests have no level, whether found by exam or by subject.
    const leveled = !source && !known(topic ?? null, subjects);
    const level = leveled ? known(params.get('level'), [...levels]) : undefined;
    const shelved = !topic && !source && !level && !page;
    const choose = (value: string) => {
        const exam = known(value, exams);
        filter({
            topic: known(value, filledTopics),
            source: exam,
            ...((exam || known(value, subjects)) && { level: undefined }),
        });
    };
    return (
        <Workspace
            title={t('title')}
            intro="LISTENING"
            wide
            back={
                shelved ? undefined : { href: '/listening', text: t('title') }
            }
            actions={
                !shelved && (
                    <div className="bg-card flex h-11 items-center rounded-full shadow-sm">
                        <Select
                            value={topic ?? source ?? 'ALL'}
                            onValueChange={choose}
                        >
                            <SelectTrigger
                                aria-label={t('kind')}
                                className={filterLook}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                                <SelectItem value="ALL">{t('all')}</SelectItem>
                                <SelectGroup>
                                    <SelectLabel className="px-3">
                                        {t('topics')}
                                    </SelectLabel>
                                    {filledTopics
                                        .filter(
                                            (code) =>
                                                code === topic ||
                                                !emptyTopics.includes(code),
                                        )
                                        .map((code) => (
                                            <SelectItem key={code} value={code}>
                                                {topicName(code)}
                                            </SelectItem>
                                        ))}
                                </SelectGroup>
                                <SelectGroup>
                                    <SelectLabel className="px-3">
                                        {t('tests')}
                                    </SelectLabel>
                                    {exams.map((exam) => (
                                        <SelectItem key={exam} value={exam}>
                                            {t('exam', { exam })}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {leveled && (
                            <Select
                                value={level ?? 'ALL'}
                                onValueChange={(next) =>
                                    filter({
                                        level:
                                            next === 'ALL' ? undefined : next,
                                    })
                                }
                            >
                                <SelectTrigger
                                    aria-label={t('level')}
                                    className={cn(
                                        filterLook,
                                        'before:bg-border before:mr-2 before:-ml-4 before:h-5 before:w-px',
                                    )}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent align="end">
                                    <SelectItem value="ALL">
                                        {t('allLevels')}
                                    </SelectItem>
                                    {levels.map((code) => (
                                        <SelectItem key={code} value={code}>
                                            {code}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    </div>
                )
            }
        >
            {shelved ? (
                <LibraryShelves
                    tab={known(params.get('tab'), ['short', 'ielts', 'vstep'])}
                    onTab={(tab) => filter({ tab })}
                />
            ) : (
                <Grid
                    filters={filters}
                    query={{ source, topic, level, page, size: pageSize }}
                />
            )}
        </Workspace>
    );
}

/** All the clips a filter matches. */
function Grid({
    filters,
    query,
}: {
    filters: ReturnType<typeof useListFilters>;
    query: ClipFilter;
}) {
    const t = useTranslations('practice.library');
    const list = useTranslations('content.list');
    const clips = useLibrary(query);
    return (
        <>
            <ListState query={clips}>
                {({ data }) =>
                    data.length ? (
                        <ul
                            aria-busy={clips.isPlaceholderData}
                            className="grid gap-5 transition-opacity aria-busy:opacity-60 sm:grid-cols-2 xl:grid-cols-3"
                        >
                            {data.map((clip) => (
                                <li key={clip.id} className="min-w-0">
                                    <ClipCard clip={clip} />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">{t('noMatch')}</p>
                            <Button
                                variant="outline"
                                onClick={() => filters.clear()}
                            >
                                {list('clear')}
                            </Button>
                        </Card>
                    )
                }
            </ListState>
            <Pager
                filters={filters}
                total={clips.data?.meta.total ?? 0}
                size={pageSize}
            />
        </>
    );
}
