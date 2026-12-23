import { getTranslations } from 'next-intl/server';
import { TwoFactorForm } from '@/features/identity/components/two-factor-form';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('twoFactor') };
}

export default function Page() {
    return <TwoFactorForm />;
}
