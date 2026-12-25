'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { useMissing } from '../hooks/use-ideas';
import { MissingWord } from './missing-word';

/** The last words written in Vietnamese. An extra: nothing at all until there are some. */
export function RecentMissing() {
    const t = useTranslations('ideas');
    const home = useTranslations('home');
    const terms = useMissing({ page: 0, size: 4 }).data?.data;
    if (!terms?.length) return null;
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{t('missing')}</h2>
                </CardTitle>
                <CardAction>
                    <Button variant="link" className="px-0" asChild>
                        <Link href="/ideas">{home('all')}</Link>
                    </Button>
                </CardAction>
            </CardHeader>
            <CardContent>
                <ul className="grid gap-x-10 sm:grid-cols-2">
                    {terms.map((term) => (
                        <MissingWord key={term.id} term={term} />
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
