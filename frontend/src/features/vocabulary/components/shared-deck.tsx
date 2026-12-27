'use client';

import { Copy, Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { copySharedDeck, type SharedDeck as Deck } from '../api/decks';
import {
    decksKey,
    useDeckAction,
    useMay,
    useSharedDeck,
} from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';
import { CardList } from './card-list';
import { ReportDeck } from './report-deck';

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
    const [reporting, report] = useState(false);
    const copy = useDeckAction(() => copySharedDeck(id), decksKey);
    const mayReview = useMay('content:review');
    const busy = copy.isPending || copy.isSuccess;
    return (
        <Workspace
            title={title}
            description={t('shared.count', { count: items.length })}
            back={{ href: '/decks/shared', text: t('shared.title') }}
            actions={
                <>
                    {mayReview && (
                        <Button variant="ghost" asChild>
                            <Link href={`/admin/decks/${id}`}>
                                {t('review.open')}
                            </Link>
                        </Button>
                    )}
                    <Button variant="ghost" onClick={() => report(true)}>
                        <Flag />
                        {t('report.open')}
                    </Button>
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
            <CardList cards={items} />
            {reporting && <ReportDeck id={id} onClose={() => report(false)} />}
        </Workspace>
    );
}
