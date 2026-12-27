'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useExamText } from '@/components/exam/exam-labels';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useDeckFlags, useWaitingDecks } from '../hooks/use-deck-reviews';

const pageSize = 20;

/** Decks that learners ask to share, for reviewers. */
export function DeckQueue() {
    const t = useTranslations('vocabulary');
    const content = useTranslations('content');
    const text = useExamText();
    const filters = useListFilters();
    const list = useWaitingDecks(filters.page, pageSize);
    const flags = useDeckFlags(0, 1).data?.meta.total;
    return (
        <Workspace
            title={t('review.title')}
            actions={
                <Button variant="outline" asChild>
                    <Link href="/admin/decks/flags">
                        {flags
                            ? t('flags.count', { count: flags })
                            : t('flags.title')}
                    </Link>
                </Button>
            }
        >
            <ListState query={list}>
                {({ data }) =>
                    data.length ? (
                        <Card className="block px-5 py-2 md:px-6">
                            <ul className="divide-y">
                                {data.map((deck) => (
                                    <li
                                        key={deck.id}
                                        className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4"
                                    >
                                        <div className="min-w-0 flex-1 basis-64">
                                            <p className="text-lg leading-snug font-extrabold break-words">
                                                {deck.title}
                                            </p>
                                            <p className="text-muted-foreground text-sm font-semibold break-words">
                                                {[
                                                    t('shared.count', {
                                                        count: deck.itemCount,
                                                    }),
                                                    deck.ownerName ??
                                                        content('unknownUser'),
                                                    `${text.date(deck.submittedAt)} ${text.time(deck.submittedAt)}`,
                                                ].join(' · ')}
                                            </p>
                                            {deck.packageId && (
                                                <Link
                                                    href={`/admin/intake/${deck.packageId}`}
                                                    className="text-brand-text focus-visible:ring-ring/50 rounded-md text-sm font-semibold break-words underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                                                >
                                                    {content('flags.package', {
                                                        title:
                                                            deck.packageTitle ??
                                                            '',
                                                    })}
                                                </Link>
                                            )}
                                        </div>
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            asChild
                                        >
                                            <Link
                                                href={`/admin/decks/${deck.id}`}
                                                aria-label={t(
                                                    'review.readTitle',
                                                    { title: deck.title },
                                                )}
                                            >
                                                {t('review.read')}
                                            </Link>
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    ) : (
                        <Nothing
                            title={t('review.empty')}
                            text={t('review.emptyText')}
                        />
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

export function Nothing({ title, text }: { title: string; text: string }) {
    return (
        <Card className="enter items-center gap-4 px-6 py-14 text-center">
            <Image src="/bu-writing.svg" width={150} height={150} alt="" />
            <h2 className="text-2xl">{title}</h2>
            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                {text}
            </p>
        </Card>
    );
}
