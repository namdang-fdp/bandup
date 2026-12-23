import { getTranslations } from 'next-intl/server';
import { ResetPasswordForm } from '@/features/identity/components/reset-password-form';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('resetPassword') };
}

export default function Page() {
    return <ResetPasswordForm />;
}
