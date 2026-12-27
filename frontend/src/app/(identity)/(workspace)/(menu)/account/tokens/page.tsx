import { getTranslations } from 'next-intl/server';
import { Tokens } from '@/features/identity/components/tokens';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('tokens.title') };
}

export default function Page() {
    return <Tokens />;
}
