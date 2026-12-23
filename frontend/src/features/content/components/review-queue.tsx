'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { TestList } from './test-list';

export function ReviewQueue() {
    const t = useTranslations('content');
    return (
        <Workspace title={t('review.title')}>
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
