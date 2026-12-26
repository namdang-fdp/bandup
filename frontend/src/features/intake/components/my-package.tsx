'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useExamText } from '@/components/exam/exam-labels';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import type { PackageItem } from '../api/packages';
import { usePackage } from '../hooks/use-packages';
import { Findings } from './findings';

/** What the sender has to mend first, then what was only noticed, then the rest. */
const rank = ({ state, findings }: PackageItem) =>
    state === 'REJECTED' ? 0 : findings.length ? 1 : 2;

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
                    t(data.submit ? 'mine.submitted' : 'mine.kept'),
                    t('mine.ref', { ref: data.senderRef }),
                ].join(' · ')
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
                {({ type, items }) => (
                    <Card className="block px-5 py-2 md:px-6">
                        <ul className="divide-y">
                            {items
                                .toSorted((a, b) => rank(a) - rank(b))
                                .map((item) => (
                                    <Item
                                        key={item.id}
                                        item={item}
                                        test={type === 'TEST'}
                                    />
                                ))}
                        </ul>
                    </Card>
                )}
            </ListState>
        </Workspace>
    );
}

function Item({ item, test }: { item: PackageItem; test: boolean }) {
    const t = useTranslations('intake');
    const { content } = item;
    const state =
        item.state === 'CREATED' ? (content?.state ?? 'DELETED') : item.state;
    return (
        <li className="grid gap-2 py-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <div className="min-w-0 flex-1 basis-48">
                    {content && (
                        <p className="font-extrabold break-words">
                            {test ? (
                                <Link
                                    href={`/my/tests/${content.contentId}`}
                                    className="hover:text-brand-text focus-visible:ring-ring/50 rounded-md outline-none focus-visible:ring-[3px]"
                                >
                                    {content.title}
                                </Link>
                            ) : (
                                content.title
                            )}
                        </p>
                    )}
                    <p className="text-muted-foreground font-mono text-sm break-all">
                        {item.ref}
                    </p>
                </div>
                <Badge
                    className={`h-7 px-3 text-[0.8125rem] ${tones[state as 'PENDING']}`}
                >
                    {t(`state.${state as 'PENDING'}`)}
                </Badge>
            </div>
            <Findings findings={item.findings} />
        </li>
    );
}

const tones = {
    PENDING: 'bg-info-soft text-info',
    REJECTED: 'bg-destructive-soft text-foreground',
    DELETED: 'bg-muted text-muted-foreground',
    DRAFT: 'bg-muted text-muted-foreground',
    IN_REVIEW: 'bg-info-soft text-info',
    PUBLISHED: 'bg-success-soft text-success',
    ARCHIVED: 'bg-muted text-muted-foreground',
};
