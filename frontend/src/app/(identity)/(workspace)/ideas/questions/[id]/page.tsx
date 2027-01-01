import { getTranslations } from 'next-intl/server';
import { IdeaWrite } from '@/features/vocabulary/components/idea-write';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('ideas'))('writeTitle') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'ideas.kind',
                'ideas.topic',
                'ideas.off',
                'ideas.title',
                'ideas.writeTitle',
                'ideas.level',
                'ideas.answer',
                'ideas.answerHint',
                'ideas.length',
                'ideas.skip',
                'ideas.submit',
                'ideas.submitting',
            ]}
        >
            <IdeaWrite id={(await params).id} />
        </Texts>
    );
}
