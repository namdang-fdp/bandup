import { getTranslations } from 'next-intl/server';
import { getProviders } from '@/features/identity/api/server';
import { LoginForm } from '@/features/identity/components/login-form';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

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
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.invalidProof',
                'identity.signIn',
                'identity.signInHint',
                'identity.signingIn',
                'identity.wrongCredentials',
                'identity.emailNotVerified',
                'identity.signInProblem',
                'identity.orUseEmail',
                'identity.email',
                'identity.emailExample',
                'identity.password',
                'identity.forgotPassword',
                'identity.noAccount',
                'identity.signUp',
                'identity.toast',
            ]}
        >
            <LoginForm providers={await getProviders()} problem={problem} />
        </Texts>
    );
}
