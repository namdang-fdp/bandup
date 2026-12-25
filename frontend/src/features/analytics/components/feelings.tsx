import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAnalysis } from '../hooks/use-analytics';
import { feelingsOf, percent } from '../utils/confidence';

/** How sure the learner was, against what was right. A score never waits for it. */
export function Feelings({ attemptId }: { attemptId: string }) {
    const t = useTranslations('analytics.feelings');
    const { data, isPending } = useAnalysis(attemptId);
    // Writing has no right and wrong to be sure of.
    if (data?.status === 'READY' && !data.signals.length) return null;
    const feelings = data && feelingsOf(data);
    if (!feelings || feelings.sureRatio === null)
        return (
            <Card className="gap-2 px-5 py-5 md:px-7">
                <h2 className="text-xl">{t('title')}</h2>
                {isPending ? (
                    <Skeleton aria-busy className="h-6 w-2/3 rounded-xl" />
                ) : (
                    <p className="text-muted-foreground font-semibold">
                        {t('missing')}
                    </p>
                )}
            </Card>
        );
    const { sureWrong, sureRight, unsureRight, unsureWrong } = feelings;
    return (
        <Card className="gap-4 px-5 py-5 md:px-7">
            <div className="flex flex-wrap items-baseline gap-x-3">
                <h2 className="text-xl">{t('title')}</h2>
                <p className="text-muted-foreground font-semibold">
                    {t('sure', { percent: percent(feelings.sureRatio) })}
                </p>
            </div>
            <div className="bg-warning-soft flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl px-4 py-4">
                <div className="min-w-0 flex-1 basis-60">
                    <p className="text-lg font-extrabold">
                        {t('sureWrong', { count: sureWrong })}
                    </p>
                    <p className="text-sm font-semibold text-pretty">
                        {t(sureWrong ? 'sureWrongText' : 'noSureWrongText')}
                    </p>
                </div>
                {sureWrong > 0 && (
                    <Button asChild className="max-sm:w-full">
                        <Link href={`/attempts/${attemptId}/review?show=sure`}>
                            {t('look', { count: sureWrong })}
                        </Link>
                    </Button>
                )}
            </div>
            <dl className="grid grid-cols-3 gap-2">
                {(
                    [
                        ['sureRight', sureRight],
                        ['unsureRight', unsureRight],
                        ['unsureWrong', unsureWrong],
                    ] as const
                ).map(([name, count]) => (
                    <div
                        key={name}
                        className="bg-muted flex flex-col-reverse justify-end rounded-2xl px-3 py-3 md:px-4"
                    >
                        <dt className="text-muted-foreground text-sm leading-snug font-semibold">
                            {t(name)}
                        </dt>
                        <dd className="font-heading text-2xl leading-tight font-extrabold tabular-nums">
                            {count}
                        </dd>
                    </div>
                ))}
            </dl>
            <p className="text-muted-foreground text-sm font-semibold text-pretty">
                {t('note')}
            </p>
        </Card>
    );
}
