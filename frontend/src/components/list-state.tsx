import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useErrorMessage } from '@/lib/hooks/use-error-message';

/** Holds the place of a list until it is there, or says why it is not. */
export function ListState<Data>({
    query,
    rows = 3,
    children,
}: {
    query: UseQueryResult<Data>;
    /** Lines of the placeholder. */
    rows?: number;
    children: (data: Data) => ReactNode;
}) {
    const t = useTranslations('content');
    const message = useErrorMessage();
    if (query.error)
        return (
            <div className="grid justify-items-start gap-3">
                <FormError>{message(query.error)}</FormError>
                <Button variant="outline" onClick={() => void query.refetch()}>
                    {t('retry')}
                </Button>
            </div>
        );
    if (query.data) return children(query.data);
    if (rows === 1) return <Skeleton aria-busy className="h-20 rounded-2xl" />;
    return (
        <Card aria-busy className="gap-5 px-6">
            {Array.from({ length: rows }, (_, row) => (
                <Skeleton key={row} className="h-12 rounded-2xl" />
            ))}
        </Card>
    );
}
