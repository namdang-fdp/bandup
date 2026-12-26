'use client';

import { useQuery } from '@tanstack/react-query';
import { Copy, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { OpenPage } from '@/components/open-page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { getMyFlags } from '../api/flags';
import { getReviews, getTest, reviseTest } from '../api/tests';
import { lastSave } from '../hooks/use-autosave';
import { testsKey, useTestAction } from '../hooks/use-tests';
import { useToast } from '../hooks/use-toast';
import { MyFlags } from './my-flags';
import { ReviewHistory } from './review-history';
import { TestEditor } from './test-editor';
import { StatusBadge, useTestText } from './test-labels';
import { spotOf, TestView, type Spot } from './test-view';
import { WithdrawDialog } from './withdraw-dialog';

/** The author's page of one test: a draft can be edited, the rest only read. */
export function MyTest({ id }: { id: string }) {
    const t = useTranslations('content');
    const router = useRouter();
    const toast = useToast();
    const text = useTestText();
    const [withdrawing, setWithdrawing] = useState(false);
    const [start, setStart] = useState<Spot & { visit: number }>();
    const back = { href: '/my/tests', text: t('mine.title') };
    const test = useQuery({
        queryKey: [testsKey, 'my', id],
        queryFn: async () => {
            await lastSave();
            return getTest('my', id);
        },
        // The editor starts from what it reads once, so it must be the newest, and then stay.
        gcTime: 0,
        staleTime: Infinity,
    });
    const status = test.data?.status;
    const reviews = useQuery({
        queryKey: [testsKey, 'my', 'reviews', id],
        queryFn: () => getReviews('my', id),
        enabled: !!status && status !== 'DRAFT',
    });
    const flags = useQuery({
        queryKey: [testsKey, 'my', 'flags', id],
        queryFn: () => getMyFlags(id),
        enabled: status === 'PUBLISHED' || status === 'ARCHIVED',
    });
    const revise = useTestAction(() => reviseTest('my', id));
    return (
        <OpenPage
            query={test}
            back={back}
            gone={{ title: t('mine.goneTitle'), text: t('mine.goneText') }}
        >
            {(data) =>
                data.status === 'DRAFT' ? (
                    <TestEditor key={data.id} test={data} />
                ) : (
                    <Workspace
                        title={data.title}
                        description={text.about(data)}
                        back={back}
                        actions={
                            <>
                                <StatusBadge status={data.status} />
                                {data.status === 'IN_REVIEW' && (
                                    <Button
                                        variant="outline"
                                        onClick={() => setWithdrawing(true)}
                                    >
                                        <Undo2 />
                                        {t('mine.withdraw')}
                                    </Button>
                                )}
                                {data.status === 'PUBLISHED' && (
                                    <MorphButton
                                        variant="outline"
                                        phase={
                                            revise.isPending ? 'busy' : 'idle'
                                        }
                                        busyLabel={t('new.creating')}
                                        onClick={() =>
                                            revise.mutate(undefined, {
                                                onSuccess: (next) =>
                                                    router.push(
                                                        `/my/tests/${next.id}`,
                                                    ),
                                                onError: toast.error,
                                            })
                                        }
                                    >
                                        <Copy />
                                        {t('revise')}
                                    </MorphButton>
                                )}
                            </>
                        }
                    >
                        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
                            <TestView
                                // Every visit begins there again.
                                key={start?.visit}
                                test={data}
                                start={start}
                                renew={() => void test.refetch()}
                            />
                            <div className="contents lg:sticky lg:top-6 lg:grid lg:max-h-[calc(100dvh-3rem)] lg:gap-5 lg:overflow-y-auto">
                                {!!flags.data?.length && (
                                    <div className="max-lg:order-first">
                                        <MyFlags
                                            flags={flags.data}
                                            onOpen={(question) => {
                                                const spot = spotOf(
                                                    data,
                                                    question,
                                                );
                                                if (spot)
                                                    setStart((last) => ({
                                                        ...spot,
                                                        visit:
                                                            (last?.visit ?? 0) +
                                                            1,
                                                    }));
                                            }}
                                        />
                                    </div>
                                )}
                                {reviews.data && (
                                    <Card className="px-5">
                                        <ReviewHistory
                                            reviews={reviews.data}
                                            mine
                                        />
                                    </Card>
                                )}
                            </div>
                        </div>
                        <WithdrawDialog
                            test={withdrawing ? data : null}
                            onClose={() => setWithdrawing(false)}
                        />
                    </Workspace>
                )
            }
        </OpenPage>
    );
}
