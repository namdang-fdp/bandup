import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getPrincipal } from '@/features/identity/api/server';
import { AdminUsers } from '@/features/identity/components/admin-users';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('usersAndRoles') };
}

export default async function Page() {
    const { status, principal } = await getPrincipal();
    if (status === 401) redirect('/auth/login');
    const t = await getTranslations('identity');
    if (principal?.permissions.includes('user:manage')) return <AdminUsers />;
    const again = principal?.adminAccess === 'REAUTH_REQUIRED';
    return (
        <div className="grid flex-1 place-items-center p-5">
            <Card className="w-full max-w-md">
                <CardContent className="grid gap-5">
                    <p role="alert" className="text-lg font-semibold">
                        {principal?.adminAccess === 'MFA_REQUIRED'
                            ? t('needMfa')
                            : again
                              ? t('reauth')
                              : principal || status === 403
                                ? t('denied')
                                : t('unavailable')}
                    </p>
                    <Button asChild>
                        <Link
                            href={again ? '/auth/login' : '/account/security'}
                        >
                            {t('continue')}
                        </Link>
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
