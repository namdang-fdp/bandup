'use client';

import { useTranslations } from 'next-intl';
import {
    exams,
    known,
    Pager,
    SearchBar,
    useListFilters,
} from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useTests } from '../../hooks/use-attempts';
import { TestCard } from '../test-card';
import { RunningExam } from './running-exam';

/** Fills rows of two and of three. */
const pageSize = 24;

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
    const list = useTests({
        kind: 'FULL',
        examCode: exam,
        title: title || undefined,
        page,
        size: pageSize,
    });
    return (
        <Workspace title={t('title')} intro="MOCK_EXAM" description={t('text')}>
            <RunningExam />
            <div className="flex justify-end">
                <SearchBar filters={filters} exam={exam} defaultExam={goal} />
            </div>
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
                                        href={`/mock-exams/tests/${test.id}`}
                                    />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">
                                {title ? content('noMatch') : t('empty')}
                            </p>
                            {(title || exam) && (
                                <Button
                                    variant="outline"
                                    onClick={() =>
                                        filters.clear(goal && { exam: 'ALL' })
                                    }
                                >
                                    {content('clear')}
                                </Button>
                            )}
                        </Card>
                    )
                }
            </ListState>
            <Pager
                filters={filters}
                total={list.data?.meta.total ?? 0}
                size={pageSize}
            />
        </Workspace>
    );
}
