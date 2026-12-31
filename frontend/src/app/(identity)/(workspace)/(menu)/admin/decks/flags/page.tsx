import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { DeckFlags } from '@/features/vocabulary/components/deck-flags';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('flags.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.unknownUser',
                'content.list',
                'content.flags.urgent',
                'content.flags.resolve',
                'content.flags.dismiss',
                'content.flags.closing',
                'content.flags.package',
                'vocabulary.toast',
                'vocabulary.shared.count',
                'vocabulary.review.title',
                'vocabulary.review.read',
                'vocabulary.review.readTitle',
                'vocabulary.review.empty',
                'vocabulary.review.emptyText',
                'vocabulary.review.refused',
                'vocabulary.flags',
                'vocabulary.report.reason',
            ]}
        >
            <PermissionGate permission="content:review">
                <DeckFlags />
            </PermissionGate>
        </Texts>
    );
}
