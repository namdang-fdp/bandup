import { getTranslations } from 'next-intl/server';
import { ConnectAi } from '@/features/identity/components/connect-ai';

export async function generateMetadata() {
    return { title: (await getTranslations('identity.connect'))('title') };
}

export default function Page() {
    return <ConnectAi />;
}
