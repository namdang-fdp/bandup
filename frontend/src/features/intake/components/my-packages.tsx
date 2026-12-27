'use client';

import {
    ChevronRight,
    FileText,
    Headphones,
    Layers,
    Lightbulb,
    Newspaper,
    Package,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { IconTile, useExamText } from '@/components/exam/exam-labels';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import type { PackageSummary } from '../api/packages';
import { usePackage, usePackages } from '../hooks/use-packages';
import { SentItems } from './sent-items';
import { StateBadge } from './state-badge';

const pageSize = 20;
const everyone = ['TEST', 'DECK', 'POST'] as const;
/** Only administrators can send the last two. */
const all = [...everyone, 'LESSON', 'IDEA_QUESTION'] as const;
const icons: Record<string, typeof Package> = {
    TEST: FileText,
    DECK: Layers,
    POST: Newspaper,
    LESSON: Headphones,
    IDEA_QUESTION: Lightbulb,
};

/** What my scripts and agents sent: packages that unfold to their items. */
export function MyPackages() {
    const t = useTranslations('intake');
    const { session } = useAccount();
    const filters = useListFilters();
    const types = session.permissions.includes('user:manage') ? all : everyone;
    const type = known(filters.params.get('type'), [...types]);
    const list = usePackages(filters.page, pageSize, type);
    return (
        <Workspace title={t('mine.title')} description={t('mine.text')}>
            <Tabs
                value={type ?? 'ALL'}
                onValueChange={(next) =>
                    filters.filter({ type: next === 'ALL' ? undefined : next })
                }
                className="gap-5"
            >
                <TabsList aria-label={t('mine.types')}>
                    <TabsTrigger value="ALL">{t('mine.all')}</TabsTrigger>
                    {types.map((code) => (
                        <TabsTrigger key={code} value={code}>
                            {t(`type.${code}`)}
                        </TabsTrigger>
                    ))}
                </TabsList>
                <TabsContent value={type ?? 'ALL'} className="grid gap-4">
                    <ListState query={list}>
                        {({ data, meta }) =>
                            data.length ? (
                                <>
                                    <Card
                                        aria-busy={list.isPlaceholderData}
                                        className="block px-3 py-2 transition-opacity aria-busy:opacity-60 md:px-4"
                                    >
                                        <ul className="divide-y">
                                            {data.map((sent) => (
                                                <Row
                                                    key={sent.id}
                                                    sent={sent}
                                                />
                                            ))}
                                        </ul>
                                    </Card>
                                    <Pager
                                        filters={filters}
                                        total={meta.total}
                                        size={pageSize}
                                    />
                                </>
                            ) : type ? (
                                <Card className="items-center px-6 py-12 text-center">
                                    <p className="text-lg font-bold">
                                        {t('mine.emptyType')}
                                    </p>
                                </Card>
                            ) : (
                                <Card className="enter items-center gap-4 px-6 py-14 text-center">
                                    <h2 className="text-2xl">
                                        {t('mine.emptyTitle')}
                                    </h2>
                                    <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                        {t('mine.emptyText')}
                                    </p>
                                    <Button asChild>
                                        <Link href="/account/tokens/connect">
                                            {t('mine.toConnect')}
                                        </Link>
                                    </Button>
                                </Card>
                            )
                        }
                    </ListState>
                </TabsContent>
            </Tabs>
        </Workspace>
    );
}

function Row({ sent }: { sent: PackageSummary }) {
    const t = useTranslations('intake');
    const text = useExamText();
    const returned = sent.submit ? sent.drafts : 0;
    // What the sender has to do something about is open from the start.
    const [open, setOpen] = useState(sent.rejected + returned > 0);
    const states = [
        ['REJECTED', sent.rejected],
        ['RETURNED', returned],
        ['PENDING', sent.pending],
        ['IN_REVIEW', sent.inReview],
        ['PUBLISHED', sent.published],
        ['ARCHIVED', sent.archived],
        ['DRAFT', sent.drafts - returned],
    ] as const;
    return (
        <Collapsible asChild open={open} onOpenChange={setOpen}>
            <li>
                <CollapsibleTrigger className="group hover:bg-accent focus-visible:ring-ring/50 my-1 flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left transition-colors outline-none focus-visible:ring-[3px]">
                    <ChevronRight
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-90 motion-reduce:transition-none"
                    />
                    <IconTile
                        icon={icons[sent.type] ?? Package}
                        color="bg-brand-soft text-brand-text"
                    />
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
                        <span className="grid min-w-0 flex-1 basis-48">
                            <span className="text-lg leading-snug font-extrabold break-words">
                                {sent.title}
                            </span>
                            <span className="text-muted-foreground text-sm font-semibold">
                                {[
                                    t('items', { count: sent.total }),
                                    `${text.date(sent.createdAt)} ${text.time(sent.createdAt)}`,
                                    !sent.submit && t('mine.kept'),
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </span>
                        </span>
                        <span className="flex flex-wrap gap-2">
                            {states.map(
                                ([state, count]) =>
                                    count > 0 && (
                                        <StateBadge
                                            key={state}
                                            state={state}
                                            count={count}
                                        />
                                    ),
                            )}
                        </span>
                    </span>
                </CollapsibleTrigger>
                <CollapsibleContent className="menu-fold">
                    {/* The line of the tree starts under the arrow. */}
                    <div className="mb-3 ml-4.5 border-l-2 pr-2 pl-4 md:pl-19">
                        <Inside id={sent.id} />
                    </div>
                </CollapsibleContent>
            </li>
        </Collapsible>
    );
}

/** Read when its package unfolds. */
function Inside({ id }: { id: string }) {
    return (
        <ListState query={usePackage(id)} rows={1}>
            {(sent) => <SentItems sent={sent} />}
        </ListState>
    );
}
