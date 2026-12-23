import { redirect } from 'next/navigation';
import { SessionGate } from '@/features/identity/components/session-gate';
import { hasSessionCookie } from '@/lib/auth/session';

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    if (!(await hasSessionCookie())) redirect('/auth/login');
    return <SessionGate>{children}</SessionGate>;
}
