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
import { useLeague } from '../hooks/use-league';

/** The learner's own place this week. An extra: nothing at all without an open board. */
export function LeagueCard() {
    const t = useTranslations('league');
    const { data } = useLeague();
    const me = data?.board.find((row) => row.me);
    if (!me?.division) return null;
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{t('title')}</h2>
                </CardTitle>
                <CardAction>
                    <Button variant="link" className="px-0" asChild>
                        <Link href="/league">{t('open')}</Link>
                    </Button>
                </CardAction>
            </CardHeader>
            <CardContent className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="font-heading text-3xl leading-tight font-extrabold tabular-nums">
                    {t('place', {
                        rank: me.rank,
                        people: data!.board.length,
                    })}
                </p>
                <p className="text-muted-foreground font-semibold">
                    {t('yours', { division: t(`division.${me.division}`) })}
                    {' · '}
                    {t('row.xp', { xp: me.xp })}
                </p>
            </CardContent>
        </Card>
    );
}
