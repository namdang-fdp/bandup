'use client';

import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    copySharedDeck,
    unshareDeck,
    type SharedDeck as Deck,
} from '../api/decks';
import {
    decksKey,
    useDeckAction,
    useMayPublish,
    useSharedDeck,
} from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import { DeleteDialog } from './delete-dialog';
import { Example } from './flip-card';

/** A deck for everybody: its cards, and a way to make it one's own. */
export function SharedDeck({ id }: { id: string }) {
    const t = useTranslations('vocabulary.shared');
    const deck = useSharedDeck(id);
    return (
        <OpenPage
            query={deck}
            back={{ href: '/decks/shared', text: t('title') }}
        >
            {(data) => <Content deck={data} />}
        </OpenPage>
    );
}

function Content({ deck: { id, title, description, items } }: { deck: Deck }) {
    const t = useTranslations('vocabulary');
    const message = useErrorMessage();
    const router = useRouter();
    const toast = useToast();
    const [asking, ask] = useState(false);
    const copy = useDeckAction(() => copySharedDeck(id), decksKey);
    // Only my own lists are read again: this page would find nothing.
    const takeDown = useDeckAction(() => unshareDeck(id), decksKey);
    const mayPublish = useMayPublish();
    const busy = copy.isPending || copy.isSuccess;
    return (
        <Workspace
            title={title}
            description={t('shared.count', { count: items.length })}
            back={{ href: '/decks/shared', text: t('shared.title') }}
            actions={
                <>
                    {mayPublish && (
                        <Button variant="ghost" onClick={() => ask(true)}>
                            {t('share.stop')}
                        </Button>
                    )}
                    <MorphButton
                        phase={busy ? 'busy' : 'idle'}
                        busyLabel={t('shared.copying')}
                        onClick={() =>
                            !busy &&
                            copy.mutate(undefined, {
                                onSuccess: (mine) => {
                                    toast.success('deckCopied');
                                    router.push(`/decks/${mine.id}`);
                                },
                            })
                        }
                    >
                        <Copy />
                        {t('shared.copy')}
                    </MorphButton>
                </>
            }
        >
            <FormError>{copy.error && message(copy.error)}</FormError>
            {description && (
                <p className="text-muted-foreground max-w-[70ch] break-words whitespace-pre-line">
                    {description}
                </p>
            )}
            <Card className="gap-2 px-5 py-5 md:px-7">
                <h2 className="font-sans text-lg font-extrabold">
                    {t('deck.cards')}
                </h2>
                <ul className="divide-y">
                    {items.map((card) => (
                        <li
                            key={card.id}
                            className="grid gap-1 py-3 [contain-intrinsic-size:auto_5rem] [content-visibility:auto] md:grid-cols-2 md:gap-6"
                        >
                            <div className="min-w-0">
                                <p className="break-words">
                                    <span lang="en" className="font-extrabold">
                                        {card.term}
                                    </span>{' '}
                                    <span className="text-muted-foreground text-sm">
                                        {[card.partOfSpeech, card.ipa]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </p>
                                <p lang="vi" className="break-words">
                                    {card.meaningVi}
                                </p>
                            </div>
                            <div className="grid min-w-0 content-start text-sm">
                                <Example card={card} />
                            </div>
                        </li>
                    ))}
                </ul>
            </Card>
            {asking && (
                <DeleteDialog
                    title={t('share.stopTitle', { title })}
                    text={t('share.stopText')}
                    action={takeDown}
                    confirm={{ text: t('share.stop'), busy: t('share.busy') }}
                    onClose={() => ask(false)}
                    onConfirm={() =>
                        takeDown.mutate(undefined, {
                            onSuccess: () => {
                                toast.success('deckUnshared');
                                router.replace('/decks/shared');
                            },
                        })
                    }
                />
            )}
        </Workspace>
    );
}
