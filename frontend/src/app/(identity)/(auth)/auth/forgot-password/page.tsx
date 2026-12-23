import { getTranslations } from 'next-intl/server';
import { ForgotPasswordForm } from '@/features/identity/components/forgot-password-form';

export async function generateMetadata() {
    return {
        title: (await getTranslations('identity'))('forgotPasswordTitle'),
    };
}

export default function Page() {
    return <ForgotPasswordForm />;
}
