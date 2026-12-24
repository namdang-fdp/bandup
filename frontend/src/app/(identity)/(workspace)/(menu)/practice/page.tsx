import { getTranslations } from 'next-intl/server';
import { Practice } from '@/features/practice/components/practice';

export async function generateMetadata() {
    return { title: (await getTranslations('practice'))('title') };
}

export default function Page() {
    return <Practice />;
}
