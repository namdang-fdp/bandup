'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { NoteDialog } from '@/components/note-dialog';
import { OpenPage } from '@/components/open-page';
import { useReading } from '@/components/reading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { gooeyToast } from '@/components/ui/goey-toaster';
import { MorphButton } from '@/components/ui/morph-button';
import { Separator } from '@/components/ui/separator';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    archiveDeck,
    publishDeck,
    returnDeck,
    type SubmittedDeck,
} from '../api/deck-reviews';
import { useSubmittedDeck } from '../hooks/use-deck-reviews';
import { decksKey, useDeckAction, useMay } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import { ReadingLink } from './reading-link';
import { CardList } from './card-list';
import { DeckSteps } from './deck-steps';

/** The copy of a deck that its owner sent, and what a reviewer can decide about it. */
export function DeckReview({ id }: { id: string }) {
    const t = useTranslations('vocabulary');
    const content = useTranslations('content');
    const deck = useSubmittedDeck(id);
    const waits = deck.data?.status === 'IN_REVIEW';
    const within = useReading(waits ? deck.data?.submissionId : undefined);
    const back = within?.back ?? {
        href: '/admin/decks',
        text: t('review.title'),
    };
    return (
        <OpenPage query={deck} back={back}>
            {(data) => (
                <Workspace
                    title={data.title}
                    description={`${data.ownerName ?? content('unknownUser')} · ${t('shared.count', { count: data.items.length })}`}
                    back={back}
                    actions={
                        <Badge
                            className={`h-7 px-3 text-[0.8125rem] ${tones[data.status]}`}
                        >
                            {content(`status.${data.status}`)}
                        </Badge>
                    }
                >
                    {within?.bar}
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
                        <div className="grid min-w-0 gap-5">
                            {data.coverUrl && (
                                <Image
                                    src={data.coverUrl}
                                    width={640}
                                    height={360}
                                    alt=""
                                    unoptimized
                                    className="aspect-video w-full max-w-md rounded-3xl object-cover"
                                />
                            )}
                            {(data.shelf ||
                                data.kind ||
                                data.topic ||
                                data.source) && (
                                <p className="font-semibold break-words">
                                    {[
                                        data.shelf &&
                                            t(`discover.shelf.${data.shelf}`),
                                        data.kind &&
                                            t(`discover.kind.${data.kind}`),
                                        data.topic &&
                                            content(`topic.${data.topic}`),
                                        data.source,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            )}
                            {data.description && (
                                <p className="max-w-[70ch] break-words whitespace-pre-line">
                                    {data.description}
                                </p>
                            )}
                            <CardList cards={data.items} />
                        </div>
                        <Decision
                            deck={data}
                            onward={within?.onward ?? back.href}
                            reload={() => void deck.refetch()}
                        />
                    </div>
                </Workspace>
            )}
        </OpenPage>
    );
}

const tones = {
    IN_REVIEW: 'bg-info-soft text-info',
    PUBLISHED: 'bg-success-soft text-success',
    ARCHIVED: 'bg-muted text-muted-foreground',
};

function Decision({
    deck,
    onward,
    reload,
}: {
    deck: SubmittedDeck;
    onward: string;
    reload: () => void;
}) {
    const t = useTranslations('vocabulary.review');
    const errors = useTranslations('errors');
    const text = useExamText();
    const message = useErrorMessage();
    const toast = useToast();
    const router = useRouter();
    const [asking, ask] = useState<'return' | 'archive' | null>(null);
    const mayPublish = useMay('content:publish');
    // Only administrators have this permission, and only they decide about their own.
    const mayDecide = useMay('user:manage') || !deck.own;
    const waiting = deck.status === 'IN_REVIEW';
    // Only lists are read again: this page may find nothing any more.
    const publish = useDeckAction(
        () => publishDeck(deck.id, deck.submissionId),
        decksKey,
    );
    const decide = useDeckAction(
        (note: string): Promise<unknown> =>
            asking === 'return'
                ? returnDeck(deck.id, deck.submissionId, note)
                : archiveDeck(deck.id, note),
        decksKey,
    );
    /** The owner or another reviewer was faster, so what is on screen is old. */
    const refused = (error: unknown) => {
        if (!(error instanceof ApiError) || error.status !== 409) return;
        gooeyToast.error(t('refused'), message(error));
        ask(null);
        reload();
    };
    const done = (name: 'deckPublished' | 'deckReturned' | 'deckArchived') => {
        toast.success(name);
        router.push(onward);
    };
    return (
        <Card className="gap-5 px-5 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
            <p className="text-muted-foreground text-sm font-semibold">
                {t('sent', {
                    date: text.date(deck.submittedAt),
                    time: text.time(deck.submittedAt),
                })}
            </p>
            {waiting && deck.shared && (
                <p className="bg-info-soft rounded-2xl px-4 py-3 font-semibold">
                    {t('again')}
                </p>
            )}
            {deck.copies.length > 0 && (
                <div className="bg-warning-soft grid gap-1.5 rounded-2xl px-4 py-3">
                    <p className="font-semibold">{t('copies')}</p>
                    <ul className="grid gap-1">
                        {deck.copies.map(({ deckId, title, same, total }) => (
                            <li key={deckId} className="text-sm break-words">
                                <Link
                                    href={`/decks/shared/${deckId}`}
                                    className="focus-visible:ring-ring/50 rounded-md font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                                >
                                    {title}
                                </Link>{' '}
                                · {t('same', { same, total })}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {!mayDecide && (
                <p className="bg-info-soft rounded-2xl px-4 py-3 font-semibold">
                    {errors('OWN_DECK')}
                </p>
            )}
            {mayDecide && waiting && (
                <div className="grid gap-2.5">
                    <p className="empty:hidden">
                        {publish.error && message(publish.error)}
                    </p>
                    {mayPublish && (
                        <>
                            <MorphButton
                                phase={publish.isPending ? 'busy' : 'idle'}
                                busyLabel={t('publishing')}
                                onClick={() =>
                                    publish.mutate(undefined, {
                                        onSuccess: () => done('deckPublished'),
                                        onError: refused,
                                    })
                                }
                            >
                                <Check />
                                {t('publish')}
                            </MorphButton>
                            <p className="text-muted-foreground text-sm font-semibold">
                                {t('publishHint')}
                            </p>
                        </>
                    )}
                    {!deck.own && (
                        <Button
                            variant="outline"
                            onClick={() => {
                                decide.reset();
                                ask('return');
                            }}
                        >
                            {t('return')}
                        </Button>
                    )}
                </div>
            )}
            {mayDecide && mayPublish && deck.shared && (
                <Button
                    variant="outline"
                    onClick={() => {
                        decide.reset();
                        ask('archive');
                    }}
                >
                    {t('archive')}
                </Button>
            )}
            <ReadingLink deck={deck} editable={mayPublish} />
            <Separator />
            <DeckSteps steps={deck.history} />
            {asking && (
                <NoteDialog
                    title={t(`${asking}Title`)}
                    text={t(`${asking}Text`)}
                    label={t('note')}
                    confirm={t(asking)}
                    sending={t('sending')}
                    destructive={asking === 'archive'}
                    busy={decide.isPending}
                    error={decide.error}
                    onClose={() => ask(null)}
                    onSend={(note) =>
                        decide.mutate(note, {
                            onSuccess: () =>
                                done(
                                    asking === 'return'
                                        ? 'deckReturned'
                                        : 'deckArchived',
                                ),
                            onError: refused,
                        })
                    }
                />
            )}
        </Card>
    );
}
