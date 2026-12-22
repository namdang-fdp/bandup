import { redirect } from 'next/navigation';
import { hasSessionCookie } from '@/lib/auth/session';
import { Protected } from '@/features/identity/components/session';
export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    if (!(await hasSessionCookie())) redirect('/auth/login');
    return <Protected>{children}</Protected>;
}
