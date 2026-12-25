import { getTranslations } from 'next-intl/server';
import { Ideas } from '@/features/vocabulary/components/ideas';

export async function generateMetadata() {
    return { title: (await getTranslations('ideas'))('title') };
}

export default function Page() {
    return <Ideas />;
}
