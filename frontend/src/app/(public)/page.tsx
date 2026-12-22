import { LocaleSwitcher } from '@/features/identity/components/locale-switcher';
import { Landing } from '@/features/marketing/components/landing';
import { hasSessionCookie } from '@/lib/session-cookie';

export default async function Page() {
    return (
        <Landing>
            <LocaleSwitcher signedIn={await hasSessionCookie()} />
        </Landing>
    );
}
