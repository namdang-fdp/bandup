import { getTranslations } from 'next-intl/server';
import { Dictation } from '@/features/practice/components/dictation';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return {
        title: (await getTranslations('practice.shadowing'))('pageTitle'),
    };
}

export default async function Page({
    params,
}: {
    params: Promise<{ clipId: string }>;
}) {
    return (
        <Texts
            names={[
                'content.cancel',
                'practice.audio',
                'practice.dictation',
                'practice.shortcuts',
                'practice.player',
                'practice.shadowing',
            ]}
        >
            <Dictation {...await params} />
        </Texts>
    );
}
