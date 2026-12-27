import { getTranslations } from 'next-intl/server';
import { getProviders } from '@/features/identity/api/server';
import { LoginForm } from '@/features/identity/components/login-form';

// Set by auth/src/http/navigation.ts and auth/src/account/sign-up.ts.
const problems = ['oauth', 'limited', 'unavailable', 'closed'] as const;

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('signIn') };
}

export default async function Page({
    searchParams,
}: {
    searchParams: Promise<{ error?: string | string[] }>;
}) {
    const { error } = await searchParams;
    const problem = problems.find((code) => code === error);
    return <LoginForm providers={await getProviders()} problem={problem} />;
}
