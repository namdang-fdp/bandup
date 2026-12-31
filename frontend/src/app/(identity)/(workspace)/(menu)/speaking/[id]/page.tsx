import { getTranslations } from 'next-intl/server';
import { Result } from '@/features/speaking/components/result';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('result.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'content.cancel',
                'content.helpAbout',
                'content.saveCards',
                'speaking.mic.problem',
                'speaking.history.testRemoved',
                'speaking.result',
            ]}
        >
            <Result {...await params} />
        </Texts>
    );
}
