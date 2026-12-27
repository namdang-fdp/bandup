'use client';

import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useKeys } from '@/lib/hooks/use-keys';
import { useReviewPackage } from '../hooks/use-packages';
import { nextToRead, readingHref } from '../reading';
import { Findings } from './findings';
import { Key } from './key';

/** On top of what is read for its package: what the machine noticed, and the way on. */
export function PackageBar({
    packageId,
    itemId,
    error,
}: {
    packageId: string;
    itemId: string;
    /** Why this item does not count as read. */
    error?: unknown;
}) {
    const t = useTranslations('intake.review');
    const router = useRouter();
    const message = useErrorMessage();
    const query = useReviewPackage(packageId);
    const next = query.data && nextToRead(query.data, itemId);
    const href =
        (next && readingHref(query.data!, next)) ??
        `/admin/intake/${packageId}`;
    useKeys((key) => {
        if (key.toLowerCase() !== 'j' || !query.data) return false;
        // One key must not throw away what was typed.
        if (document.querySelector('form[data-unsaved]')) return false;
        router.push(href);
        return true;
    });
    return (
        <Card className="gap-3 px-5 py-4">
            <ListState query={query} rows={1}>
                {({ title, items, samples }) => {
                    const index = items.findIndex(({ id }) => id === itemId);
                    const item = items[index];
                    return (
                        <>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                                <div className="min-w-0 flex-1 basis-52">
                                    <p className="font-extrabold break-words">
                                        <Link
                                            href={`/admin/intake/${packageId}`}
                                            className="hover:text-brand-text focus-visible:ring-ring/50 rounded-md outline-none focus-visible:ring-[3px]"
                                        >
                                            {title}
                                        </Link>
                                    </p>
                                    <p className="text-muted-foreground text-sm font-semibold">
                                        {[
                                            item &&
                                                t('position', {
                                                    number: index + 1,
                                                    total: items.length,
                                                }),
                                            samples.needed > 0 &&
                                                t('samples', samples),
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                </div>
                                {item?.sample && (
                                    <Badge className="bg-info-soft text-info h-7 px-3 text-[0.8125rem]">
                                        {t('sample')}
                                    </Badge>
                                )}
                                <Button variant="secondary" asChild>
                                    <Link href={href}>
                                        {t(next ? 'next' : 'back')}
                                        <ArrowRight />
                                        <Key name="J" />
                                    </Link>
                                </Button>
                            </div>
                            {item?.edited && (
                                <p className="bg-warning-soft rounded-2xl px-4 py-2.5 font-semibold">
                                    {t('edited')}
                                </p>
                            )}
                            {item &&
                                (item.findings.length ? (
                                    <Findings findings={item.findings} />
                                ) : (
                                    <p className="text-muted-foreground font-semibold">
                                        {t('nothing')}
                                    </p>
                                ))}
                            <FormError>
                                {error ? message(error) : null}
                            </FormError>
                        </>
                    );
                }}
            </ListState>
        </Card>
    );
}
