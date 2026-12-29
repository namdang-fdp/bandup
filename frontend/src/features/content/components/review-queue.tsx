'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useFlags } from '../hooks/use-flags';
import { TestList } from './test-list';

export function ReviewQueue() {
    const t = useTranslations('content');
    const flags = useFlags(0, 1).data?.meta.total;
    return (
        <Workspace
            title={t('review.title')}
            actions={
                <>
                    <Button variant="outline" asChild>
                        <Link href="/admin/tests/parts">
                            {t('parts.title')}
                        </Link>
                    </Button>
                    <Button variant="outline" asChild>
                        <Link href="/admin/tests/flags">
                            {flags
                                ? t('flags.count', { count: flags })
                                : t('flags.title')}
                        </Link>
                    </Button>
                </>
            }
        >
            <TestList
                scope="admin"
                statuses={['IN_REVIEW', 'PUBLISHED', 'ARCHIVED']}
                defaultStatus="IN_REVIEW"
                renderActions={(test) => (
                    <Button variant="secondary" size="sm" asChild>
                        <Link href={`/admin/tests/${test.id}`}>
                            {t(
                                test.status === 'IN_REVIEW'
                                    ? 'review.read'
                                    : 'review.view',
                            )}
                        </Link>
                    </Button>
                )}
                empty={
                    <Card className="enter items-center gap-4 px-6 py-14 text-center">
                        <Image
                            src="/bu-writing.svg"
                            width={150}
                            height={150}
                            alt=""
                        />
                        <h2 className="text-2xl">{t('review.empty')}</h2>
                        <p className="text-muted-foreground max-w-[52ch] text-pretty">
                            {t('review.emptyText')}
                        </p>
                    </Card>
                }
            />
        </Workspace>
    );
}
