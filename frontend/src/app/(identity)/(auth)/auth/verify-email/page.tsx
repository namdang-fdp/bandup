import { getTranslations } from 'next-intl/server';
import { VerifyEmail } from '@/features/identity/components/verify-email';
import { identityFormTexts, inboxTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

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
        <Texts
            names={[
                ...identityFormTexts,
                ...inboxTexts,
                'identity.invalidProof',
                'identity.signIn',
                'identity.email',
                'identity.emailExample',
                'identity.sendVerification',
                'identity.backToSignIn',
                'identity.emailResult',
                'identity.backToAccount',
                'identity.toast',
            ]}
        >
            <VerifyEmail
                result={typeof result === 'string' ? result : undefined}
            />
        </Texts>
    );
}
