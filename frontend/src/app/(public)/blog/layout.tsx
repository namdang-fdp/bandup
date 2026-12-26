import { OpenShell } from '@/features/identity/components/open-shell';
import { hasSessionCookie } from '@/lib/auth/session';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <OpenShell signedIn={await hasSessionCookie()}>{children}</OpenShell>
    );
}
