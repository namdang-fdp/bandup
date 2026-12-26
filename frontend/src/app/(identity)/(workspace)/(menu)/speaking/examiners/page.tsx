import { getTranslations } from 'next-intl/server';
import { Examiners } from '@/features/speaking/components/examiners';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('examiners.title') };
}

export default function Page() {
    return <Examiners />;
}
