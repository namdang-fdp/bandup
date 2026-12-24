import { getTranslations } from 'next-intl/server';
import { DictationList } from '@/features/practice/components/dictation-list';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.dictation'))('title') };
}

export default function Page() {
    return <DictationList />;
}
