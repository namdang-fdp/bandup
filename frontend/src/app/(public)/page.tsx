import { LocaleSwitcher } from '@/features/identity/components/locale-switcher';
import { Landing } from '@/features/marketing/components/landing';
import { hasSessionCookie } from '@/lib/auth/session';

export default async function Page() {
    return (
        <Landing>
            <LocaleSwitcher signedIn={await hasSessionCookie()} />
        </Landing>
    );
}
