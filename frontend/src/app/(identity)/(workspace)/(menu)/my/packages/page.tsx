import { getTranslations } from 'next-intl/server';
import { MyPackages } from '@/features/intake/components/my-packages';

export async function generateMetadata() {
    return { title: (await getTranslations('intake'))('mine.title') };
}

export default function Page() {
    return <MyPackages />;
}
