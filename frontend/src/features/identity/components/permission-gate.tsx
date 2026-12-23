import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getPrincipal } from '../api/server';

/** Shows its children to those who may, and tells everyone else what is missing. */
export async function PermissionGate({
    permission,
    children,
}: {
    permission: string;
    children: ReactNode;
}) {
    const { status, principal } = await getPrincipal();
    if (status === 401) redirect('/auth/login');
    if (principal?.permissions.includes(permission)) return children;
    const t = await getTranslations('identity');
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
