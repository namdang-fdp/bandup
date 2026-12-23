import { getTranslations } from 'next-intl/server';
import { VerifyEmail } from '@/features/identity/components/verify-email';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('verifyEmail') };
}

export default async function Page({
    searchParams,
}: {
    searchParams: Promise<{ result?: string | string[] }>;
}) {
    const { result } = await searchParams;
    return (
        <VerifyEmail result={typeof result === 'string' ? result : undefined} />
    );
}
