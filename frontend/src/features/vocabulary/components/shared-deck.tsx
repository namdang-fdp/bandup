'use client';

import { Copy, Flag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { Button } from '@/components/ui/button';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { isAdmin, useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { SharedDeck as Deck } from '../api/decks';
import { useCopyDeck } from '../hooks/use-copy-deck';
import { useMay, useSharedDeck } from '../hooks/use-decks';
import { CardList } from './card-list';
import { ReportDeck } from './report-deck';

/** A deck for everybody: its cards, and a way to make it one's own. */
export function SharedDeck({ id }: { id: string }) {
    const deck = useSharedDeck(id);
    return (
        <OpenPage query={deck} back={useBack()}>
            {(data) => <Content deck={data} />}
        </OpenPage>
    );
}

/** An administrator comes from a review and has no decks to go back to. */
function useBack() {
    const t = useTranslations('vocabulary');
    return isAdmin(useAccount().session)
        ? { href: '/admin/decks', text: t('review.title') }
        : { href: '/decks', text: t('title') };
}

function Content({ deck: { id, title, description, items } }: { deck: Deck }) {
    const t = useTranslations('vocabulary');
    const message = useErrorMessage();
    const [reporting, report] = useState(false);
    const copy = useCopyDeck(id);
    const back = useBack();
    const mayReview = useMay('content:review');
    return (
        <Workspace
            title={title}
            description={t('shared.count', { count: items.length })}
            back={back}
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
                        phase={copy.busy ? 'busy' : 'idle'}
                        busyLabel={t('shared.copying')}
                        onClick={copy.start}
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
