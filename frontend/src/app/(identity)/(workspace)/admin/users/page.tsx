import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { AdminUsers } from '@/features/identity/components/admin-users';
import type { Session } from '@/features/identity/api/identity';
export default async function Page() {
    const store = await cookies();
    const cookie =
        store.get('__Secure-bandup.session_token') ??
        store.get('bandup.session_token');
    if (!cookie) redirect('/auth/login');
    const t = await getTranslations('identity');
    const response = await fetch(
        (process.env.SPRING_INTERNAL_URL ?? 'http://backend:8080') +
            '/api/v1/auth/me',
        {
            headers: { cookie: cookie.name + '=' + cookie.value },
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.timeout(5000),
        },
    ).catch(() => null);
    if (response?.status === 401) redirect('/auth/login');
    const principal: Session | undefined = response?.ok
        ? (await response.json().catch(() => null))?.data
        : undefined;
    if (principal?.permissions.includes('user:manage')) return <AdminUsers />;
    return (
        <main className="panel auth-card">
            <p role="alert">
                {principal?.adminAccess === 'MFA_REQUIRED'
                    ? t('needMfa')
                    : principal?.adminAccess === 'REAUTH_REQUIRED'
                      ? t('reauth')
                      : principal || response?.status === 403
                        ? t('denied')
                        : t('unavailable')}
            </p>
            <Link
                href={
                    principal?.adminAccess === 'REAUTH_REQUIRED'
                        ? '/auth/login'
                        : '/account/security'
                }
            >
                {t('continue')}
            </Link>
        </main>
    );
}
