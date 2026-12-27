'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRef } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { dismissFlag, resolveFlag, type DeckFlag } from '../api/deck-reviews';
import { useDeckFlags } from '../hooks/use-deck-reviews';
import { useDeckAction, useMay } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import { Nothing } from './deck-queue';

const pageSize = 20;

/** Open reports about shared decks, for reviewers. */
export function DeckFlags() {
    const t = useTranslations('vocabulary');
    const filters = useListFilters();
    const list = useDeckFlags(filters.page, pageSize);
    const box = useRef<HTMLDivElement>(null);
    return (
        <Workspace
            title={t('flags.title')}
            back={{ href: '/admin/decks', text: t('review.title') }}
        >
            {/* A closed report takes its buttons along, so the focus needs another place. */}
            <div ref={box} tabIndex={-1} className="grid gap-4 outline-none">
                <ListState query={list}>
                    {({ data }) =>
                        data.length ? (
                            <Card className="block px-5 py-2 md:px-6">
                                <ul className="divide-y">
                                    {data.map((flag) => (
                                        <Row
                                            key={flag.id}
                                            flag={flag}
                                            onClosed={() =>
                                                box.current?.focus()
                                            }
                                            onRefused={() =>
                                                void list.refetch()
                                            }
                                        />
                                    ))}
                                </ul>
                            </Card>
                        ) : (
                            <Nothing
                                title={t('flags.empty')}
                                text={t('flags.emptyText')}
                            />
                        )
                    }
                </ListState>
                <Pager
                    filters={filters}
                    total={list.data?.meta.total ?? 0}
                    size={pageSize}
                />
            </div>
        </Workspace>
    );
}

function Row({
    flag,
    onClosed,
    onRefused,
}: {
    flag: DeckFlag;
    onClosed: () => void;
    /** Somebody else may have been faster. */
    onRefused: () => void;
}) {
    const t = useTranslations('vocabulary');
    const content = useTranslations('content');
    const errors = useTranslations('errors');
    const message = useErrorMessage();
    const text = useExamText();
    const toast = useToast();
    const resolve = useDeckAction(resolveFlag);
    const dismiss = useDeckAction(dismissFlag);
    const busy = resolve.isPending || dismiss.isPending;
    // Only administrators have this permission, and only they decide about their own.
    const mayClose = useMay('user:manage') || !flag.own;
    const close = (action: typeof resolve) =>
        action.mutate(flag.id, {
            onSuccess: () => {
                toast.success('flagClosed');
                onClosed();
            },
            onError: (error) => {
                gooeyToast.error(t('review.refused'), message(error));
                onRefused();
            },
        });
    return (
        <li className="grid gap-x-6 gap-y-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="grid min-w-0 gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-lg leading-snug font-extrabold">
                        {t(`report.reason.${flag.reason}`)}
                    </p>
                    {['COPYRIGHT', 'INAPPROPRIATE'].includes(flag.reason) && (
                        <Badge className="bg-destructive-soft text-foreground h-7 px-3 text-[0.8125rem]">
                            {content('flags.urgent')}
                        </Badge>
                    )}
                </div>
                {[
                    {
                        href: `/admin/decks/${flag.deckId}`,
                        words: flag.deckTitle,
                    },
                    flag.packageId && {
                        href: `/admin/intake/${flag.packageId}`,
                        words: content('flags.package', {
                            title: flag.packageTitle ?? '',
                        }),
                    },
                ].map(
                    (link) =>
                        link && (
                            <p
                                key={link.href}
                                className="min-w-0 font-semibold break-words"
                            >
                                <Link
                                    href={link.href}
                                    className="text-brand-text focus-visible:ring-ring/50 rounded-md underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                                >
                                    {link.words}
                                </Link>
                            </p>
                        ),
                )}
                {flag.note && (
                    <p className="bg-muted rounded-2xl px-4 py-2.5 break-words whitespace-pre-line">
                        {flag.note}
                    </p>
                )}
                <p className="text-muted-foreground text-sm font-semibold">
                    {text.date(flag.createdAt)}, {text.time(flag.createdAt)}
                </p>
            </div>
            {mayClose ? (
                <div className="flex flex-wrap gap-2">
                    <MorphButton
                        size="sm"
                        phase={resolve.isPending ? 'busy' : 'idle'}
                        busyLabel={content('flags.closing')}
                        disabled={busy}
                        onClick={() => close(resolve)}
                    >
                        {content('flags.resolve')}
                    </MorphButton>
                    <MorphButton
                        size="sm"
                        variant="outline"
                        phase={dismiss.isPending ? 'busy' : 'idle'}
                        busyLabel={content('flags.closing')}
                        disabled={busy}
                        onClick={() => close(dismiss)}
                    >
                        {content('flags.dismiss')}
                    </MorphButton>
                </div>
            ) : (
                <p className="bg-info-soft max-w-60 rounded-2xl px-4 py-2.5 text-sm font-semibold">
                    {errors('OWN_DECK_FLAG')}
                </p>
            )}
        </li>
    );
}
