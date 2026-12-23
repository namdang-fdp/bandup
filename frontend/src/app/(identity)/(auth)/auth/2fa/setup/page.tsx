import { getTranslations } from 'next-intl/server';
import { TwoFactorSetup } from '@/features/identity/components/two-factor-setup';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('setUpAgain') };
}

export default function Page() {
    return <TwoFactorSetup />;
}
