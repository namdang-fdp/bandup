import { getTranslations } from 'next-intl/server';
import { NewSession } from '@/features/speaking/components/setup/flow';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('title') };
}

export default function Page() {
    return <NewSession />;
}
