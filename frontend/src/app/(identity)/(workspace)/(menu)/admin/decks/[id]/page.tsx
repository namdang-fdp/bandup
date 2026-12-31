import { getTranslations } from 'next-intl/server';
import { DeckReview } from '@/features/vocabulary/components/deck-review';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { packageTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';
import { PackageReading } from '../../package-reading';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary.review'))('title') };
}

export default async function Page({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { id } = await params;
    return (
        <Texts
            names={[
                ...packageTexts,
                'content.problem',
                'content.status',
                'content.unknownUser',
                'content.origin.mark',
                'content.topic',
                'content.history.title',
                'vocabulary.deck.flip',
                'vocabulary.deck.cards',
                'vocabulary.card.goesWith',
                'vocabulary.card.list',
                'vocabulary.toast',
                'vocabulary.shared.count',
                'vocabulary.listen',
                'vocabulary.review',
                'vocabulary.discover.kind',
                'vocabulary.discover.shelf',
                'content.close',
                'content.list',
            ]}
        >
            <PermissionGate permission="content:review">
                <PackageReading query={await searchParams}>
                    <DeckReview id={id} />
                </PackageReading>
            </PermissionGate>
        </Texts>
    );
}
