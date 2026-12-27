'use client';

import { useTranslations } from 'next-intl';
import { useExamText } from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { usePackage } from '../hooks/use-packages';
import { SentItems } from './sent-items';

/** One package on its own, for news and for the link an AI gets back. */
export function MyPackage({ id }: { id: string }) {
    const t = useTranslations('intake');
    const text = useExamText();
    const sent = usePackage(id);
    const { data } = sent;
    return (
        <Workspace
            title={data?.title ?? t('mine.title')}
            description={
                data &&
                [
                    t('items', { count: data.items.length }),
                    `${text.date(data.createdAt)} ${text.time(data.createdAt)}`,
                    !data.submit && t('mine.kept'),
                ]
                    .filter(Boolean)
                    .join(' · ')
            }
            back={{ href: '/my/packages', text: t('mine.title') }}
            actions={
                <span role="status">
                    {data?.processing && (
                        <Badge className="bg-info-soft text-info h-7 px-3 text-[0.8125rem]">
                            {t('processing')}
                        </Badge>
                    )}
                </span>
            }
        >
            <ListState query={sent}>
                {(found) => (
                    <Card className="block px-5 py-2 md:px-6">
                        <SentItems sent={found} />
                    </Card>
                )}
            </ListState>
        </Workspace>
    );
}
