import { getTranslations } from 'next-intl/server';
import { getProviders } from '@/features/identity/api/server';
import { RegisterForm } from '@/features/identity/components/register-form';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('createAccount') };
}

export default async function Page() {
    return <RegisterForm providers={await getProviders()} />;
}
