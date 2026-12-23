import { getTranslations } from 'next-intl/server';
import { getProviders } from '@/features/identity/api/server';
import { Security } from '@/features/identity/components/security';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('security') };
}

export default async function Page() {
    return <Security providers={await getProviders()} />;
}
