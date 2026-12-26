import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';

/** A page about one thing: waits for it, or says why it cannot be shown. */
export function OpenPage<Data>({
    query,
    back,
    bare = false,
    gone,
    children,
}: {
    query: UseQueryResult<Data>;
    back: { href: string; text: string };
    /** Outside WorkspaceShell, where there is no sidebar to open. */
    bare?: boolean;
    /** What to say when it does not exist, if a wrong address is not the likely reason. */
    gone?: { title: string; text: string };
    children: (data: Data) => ReactNode;
}) {
    const t = useTranslations('content');
    const status = useTranslations('status');
    const message = useErrorMessage();
    const { error } = query;
    // 400: the address does not even hold an id.
    if (error instanceof ApiError && [400, 404].includes(error.status!))
        return (
            <StatusScreen
                embedded={!bare}
                mood="wow"
                code="404"
                title={gone?.title ?? status('notFoundTitle')}
                text={gone?.text ?? status('notFoundText')}
            >
                <Button asChild>
                    <Link href={back.href}>{back.text}</Link>
                </Button>
            </StatusScreen>
        );
    if (query.data) return children(query.data);
    const waiting = error ? (
        <div className="grid justify-items-start gap-3">
            <FormError>{message(error)}</FormError>
            <Button variant="outline" onClick={() => void query.refetch()}>
                {t('retry')}
            </Button>
        </div>
    ) : (
        <Card aria-busy className="gap-5 px-6">
            <Skeleton className="h-8 w-1/2 rounded-xl" />
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
        </Card>
    );
    return bare ? (
        <main className="mx-auto w-full max-w-5xl px-4 py-8 md:px-8">
            {waiting}
        </main>
    ) : (
        <Workspace title={back.text} back={back}>
            {waiting}
        </Workspace>
    );
}
