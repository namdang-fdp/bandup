import { getTranslations } from 'next-intl/server';
import { AddCards } from '@/features/vocabulary/components/add-cards';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('add.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'identity.close',
                'content.import.more',
                'content.import.reason',
                'content.paste.copy',
                'content.paste.copied',
                'content.paste.prompt',
                'content.paste.blocked',
                'content.paste.answer',
                'content.paste.answerExample',
                'content.paste.invalid',
                'content.paste.refusal',
                'vocabulary.back',
                'vocabulary.errors',
                'vocabulary.card',
                'vocabulary.add',
                'vocabulary.toast',
            ]}
        >
            <AddCards id={(await params).id} />
        </Texts>
    );
}
