import { getTranslations } from 'next-intl/server';
import { ProfileForm } from '@/features/identity/components/profile-form';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('profile') };
}

export default function Page() {
    return <ProfileForm />;
}
