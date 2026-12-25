import { getTranslations } from 'next-intl/server';
import { Library } from '@/features/practice/components/library';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.library'))('title') };
}

export default function Page() {
    return <Library />;
}
