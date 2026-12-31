'use client';

import { BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { DeckReading as Reading } from '../api/attempts';
import { useReturns } from '../hooks/use-attempt-words';
import { useTest } from '../hooks/use-attempts';
import { StartDialog } from './start-dialog';

/** From a deck to the part of a test its words come from. */
export function DeckReading({ reading }: { reading: Reading }) {
    const t = useTranslations('practice.words');
    const message = useErrorMessage();
    const { testId, partCode, last } = reading;
    const ready = useReturns().data?.find(
        (one) => one.testId === testId && one.partCode === partCode,
    );
    const [opened, open] = useState(false);
    const test = useTest(testId ?? '', opened && !!testId);
    const parts = test.data?.sections.map(({ id, ...section }) => ({
        ...section,
        sectionId: id,
    }));
    const chosen = parts?.filter((part) => part.partCode === partCode);
    if (!testId && !last) return null;
    return (
        <div className="grid gap-3">
            {ready && (
                <p className="bg-accent justify-self-start rounded-2xl px-4 py-2 font-semibold">
                    {t('ready', {
                        known: ready.knownCount,
                        count: ready.itemCount,
                    })}
                </p>
            )}
            <div className="flex flex-wrap gap-3">
                {testId && (
                    <Button
                        variant="outline"
                        aria-busy={opened && test.isFetching}
                        onClick={() => {
                            if (opened && test.isError) void test.refetch();
                            open(true);
                        }}
                    >
                        <BookOpen aria-hidden="true" />
                        {t(
                            partCode.startsWith('LISTENING')
                                ? 'openListening'
                                : 'open',
                        )}
                    </Button>
                )}
                {last && (
                    <Button variant="ghost" asChild>
                        <Link href={`/attempts/${last.attemptId}/review`}>
                            {t('review')}
                        </Link>
                    </Button>
                )}
            </div>
            <FormError>{opened && test.error && message(test.error)}</FormError>
            {opened && test.data && parts && !!chosen?.length && (
                <StartDialog
                    unit={{
                        test: {
                            testId: test.data.id,
                            title: test.data.title,
                            parts,
                        },
                        parts: chosen,
                    }}
                    examCode={test.data.examCode}
                    onClose={() => open(false)}
                />
            )}
        </div>
    );
}
