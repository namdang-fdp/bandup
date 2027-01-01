import { getTranslations } from 'next-intl/server';
import { Library } from '@/features/practice/components/library';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.library'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'content.topic',
                'shelf',
                'practice.library',
            ]}
        >
            <Library />
        </Texts>
    );
}
