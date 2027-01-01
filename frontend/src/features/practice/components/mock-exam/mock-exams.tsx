'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { CoverCard } from '@/components/cover-card';
import { TestCover } from '@/components/covers/test-cover';
import {
    exams,
    known,
    Pager,
    SearchBar,
    useListFilters,
} from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Shelf, ShelfItem, shelfSize } from '@/components/shelf';
import { SuggestionCard } from '@/components/suggestion-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import type { AttemptSummary, TestSummary } from '../../api/attempts';
import { useAttempts, useTests } from '../../hooks/use-attempts';
import { useRunningExam } from '../../hooks/use-mock-exam';
import {
    collectionsOf,
    seriesOf,
    suggestedTests,
    type Collection,
    type Taken,
} from '../../utils/collections';
import { RunningExam } from './running-exam';

/** Of a search and of one series. Fills rows of two and of three. */
const pageSize = 24;
/** shortcut: the shelves only know this many tests, page them when there are more. */
const shelved = 100;

const grid = 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3';
const shows = ['doing', 'new'] as const;

function takenOf(attempts: AttemptSummary[]) {
    const taken = new Map<string, Taken>();
    for (const { testId, mode, status } of attempts) {
        if (mode !== 'MOCK_EXAM') continue;
        if (status === 'IN_PROGRESS') taken.set(testId, 'doing');
        else if (!taken.has(testId)) taken.set(testId, 'done');
    }
    return taken;
}

/** The tests that can be taken as a whole: only those with all four skills. */
export function MockExams() {
    const t = useTranslations('mockExam');
    const content = useTranslations('content.list');
    const goal = useAccount().profile.targetExam ?? undefined;
    const filters = useListFilters();
    const { params, title, page } = filters;
    const exam =
        params.get('exam') === 'ALL'
            ? undefined
            : (known(params.get('exam'), exams) ?? goal);
    const series = title ? null : params.get('series');
    const show = known(params.get('show'), shows);
    const list = useTests({
        kind: 'FULL',
        examCode: exam,
        title: title || undefined,
        page: title ? page : 0,
        size: title ? pageSize : shelved,
    });
    const attempts = useAttempts({
        status: ['IN_PROGRESS', 'SUBMITTED', 'GRADING', 'GRADED'],
        mode: 'MOCK_EXAM',
        size: 100,
    });
    const taken = takenOf(attempts.data?.data ?? []);
    const books = collectionsOf(list.data?.data ?? [], t('otherTests'));
    const own = seriesOf(books).find(({ name }) => name === series)?.books;
    const picked = own?.find(({ name }) => name === params.get('book'));
    const chosen = params.get('exam');
    const home = chosen ? `/mock-exams?exam=${chosen}` : '/mock-exams';
    return (
        <Workspace
            title={series ?? t('title')}
            intro={series ? undefined : 'MOCK_EXAM'}
            back={series ? { href: home, text: t('title') } : undefined}
            wide
        >
            <RunningExam />
            <div className="flex flex-wrap items-center gap-3">
                {own && own.length > 1 && (
                    <Select
                        value={picked?.name ?? 'ALL'}
                        onValueChange={(next) =>
                            filters.filter({
                                book: next === 'ALL' ? undefined : next,
                            })
                        }
                    >
                        <SelectTrigger
                            aria-label={t('bookLabel')}
                            className="bg-card h-11! rounded-full border-0 px-4 shadow-sm"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">{t('allBooks')}</SelectItem>
                            {own.map(({ name }) => (
                                <SelectItem key={name} value={name}>
                                    {name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
                {!title && !series && (
                    <Segments
                        label={t('showLabel')}
                        value={show ?? 'all'}
                        items={(['all', ...shows] as const).map((value) => ({
                            value,
                            text: t(`show.${value}`),
                        }))}
                        onChange={(next) =>
                            filters.filter({
                                show: next === 'all' ? undefined : next,
                            })
                        }
                    />
                )}
                <div className="flex w-full justify-end md:ml-auto md:w-auto">
                    <SearchBar
                        filters={filters}
                        exam={exam}
                        defaultExam={goal}
                    />
                </div>
            </div>
            <ListState query={list}>
                {({ data: tests }) => {
                    const cards = title
                        ? tests.map((test) => ({ test, label: undefined }))
                        : (picked ? [picked] : own)?.flatMap(
                              (book) => book.tests,
                          );
                    // A search is paged by the server, a series here.
                    const shown = title
                        ? cards
                        : cards?.slice(page * pageSize, (page + 1) * pageSize);
                    if (!tests.length || (series && !own))
                        return (
                            <Card className="items-center gap-4 px-6 py-12 text-center">
                                <p className="text-lg font-bold">
                                    {title ? content('noMatch') : t('empty')}
                                </p>
                                {(title || exam) && (
                                    <Button
                                        variant="outline"
                                        onClick={() =>
                                            filters.clear(
                                                goal && { exam: 'ALL' },
                                            )
                                        }
                                    >
                                        {content('clear')}
                                    </Button>
                                )}
                            </Card>
                        );
                    return shown ? (
                        <>
                            <ul
                                aria-busy={list.isPlaceholderData}
                                className={`${grid} transition-opacity aria-busy:opacity-60`}
                            >
                                {shown.map(({ test, label }) => (
                                    <li key={test.id} className="min-w-0">
                                        <MockCard
                                            test={test}
                                            label={label}
                                            state={taken.get(test.id)}
                                        />
                                    </li>
                                ))}
                            </ul>
                            <Pager
                                filters={filters}
                                total={
                                    title
                                        ? (list.data?.meta.total ?? 0)
                                        : cards!.length
                                }
                                size={pageSize}
                            />
                        </>
                    ) : (
                        <div className="grid min-w-0 gap-8">
                            {!attempts.isPending && (
                                <Suggested
                                    books={books}
                                    taken={taken}
                                    latest={attempts.data?.data[0]?.testId}
                                />
                            )}
                            <SeriesShelves
                                books={books}
                                taken={taken}
                                show={show}
                                exam={chosen}
                            />
                        </div>
                    );
                }}
            </ListState>
        </Workspace>
    );
}

function useFacts() {
    const content = useTranslations('content');
    return {
        minutes: (test: TestSummary) =>
            content('view.minutes', {
                count: Math.round(test.durationSeconds / 60),
            }),
        skills: (test: TestSummary) =>
            test.skills.map((skill) => content(`skill.${skill}`)).join(' · '),
        source: (test: TestSummary) =>
            test.aiGenerated && content('source.AI_GENERATED'),
    };
}

function Suggested({
    books,
    taken,
    latest,
}: {
    books: Collection<TestSummary>[];
    taken: Map<string, Taken>;
    latest: string | undefined;
}) {
    const t = useTranslations('mockExam');
    const facts = useFacts();
    const running = useRunningExam().data;
    const [step, setStep] = useState(0);
    const list = suggestedTests(books, taken, latest);
    // A second exam cannot start while one is running.
    const next = running ? undefined : list[step % (list.length || 1)];
    if (!next) return null;
    const { test, collection } = next;
    const done = collection.tests.filter(
        (entry) => taken.get(entry.test.id) === 'done',
    ).length;
    return (
        <SuggestionCard
            heading={t('suggested')}
            art={<TestCover test={test} />}
            title={test.title}
            meta={[facts.skills(test), facts.minutes(test)].join(' · ')}
            note={
                done
                    ? t('progress', { done, total: collection.tests.length })
                    : undefined
            }
            action={
                <Button size="lg" asChild>
                    <Link href={`/mock-exams/tests/${test.id}`}>
                        {t('start')}
                    </Link>
                </Button>
            }
            another={list.length > 1 ? () => setStep(step + 1) : undefined}
            anotherText={t('another')}
        />
    );
}

/** A row for each series, its newest book first. */
function SeriesShelves({
    books,
    taken,
    show,
    exam,
}: {
    books: Collection<TestSummary>[];
    taken: Map<string, Taken>;
    show: (typeof shows)[number] | undefined;
    exam: string | null;
}) {
    const t = useTranslations('mockExam');
    const seeAll = useTranslations('shelf')('seeAll');
    const shown = books.filter(({ tests }) => {
        if (!show) return true;
        const states = tests.map(({ test }) => taken.get(test.id));
        return show === 'new'
            ? states.every((state) => !state)
            : states.some(Boolean) && states.some((state) => state !== 'done');
    });
    if (!shown.length)
        return (
            <p className="text-muted-foreground font-bold">{t('noneShown')}</p>
        );
    return seriesOf(shown).map(({ name, books }) => {
        const tests = books.flatMap((book) => book.tests);
        const query = new URLSearchParams({ series: name });
        if (exam) query.set('exam', exam);
        return (
            <Shelf
                key={name}
                name={name}
                count={t('count', { count: tests.length })}
                action={
                    <Button variant="link" className="px-2" asChild>
                        <Link
                            href={`/mock-exams?${query}`}
                            aria-label={`${seeAll}: ${name}`}
                        >
                            {seeAll}
                        </Link>
                    </Button>
                }
            >
                {tests.slice(0, shelfSize).map(({ test, label }) => (
                    <ShelfItem key={test.id}>
                        <MockCard
                            test={test}
                            label={label}
                            state={taken.get(test.id)}
                        />
                    </ShelfItem>
                ))}
            </Shelf>
        );
    });
}

function MockCard({
    test,
    label,
    state,
}: {
    test: TestSummary;
    label?: string;
    state?: Taken;
}) {
    const t = useTranslations('mockExam');
    const facts = useFacts();
    return (
        <CoverCard
            href={`/mock-exams/tests/${test.id}`}
            art={<TestCover test={test} />}
            pill={label}
            badge={
                state && { text: t(`state.${state}`), done: state === 'done' }
            }
            title={test.title}
            lines={[
                facts.minutes(test),
                facts.skills(test),
                facts.source(test),
            ]}
        />
    );
}
