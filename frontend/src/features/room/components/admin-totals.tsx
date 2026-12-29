import { useLocale, useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { RoomTotals } from '../api/admin';
import { useTotals } from '../hooks/use-admin-rooms';
import { useStudyTime } from '../hooks/use-study-time';

const gigabyte = 1e9;

export function AdminTotals() {
    return (
        <ListState query={useTotals()} rows={1}>
            {(totals) => (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <Numbers totals={totals} />
                    <Traffic calls={totals.calls} />
                </div>
            )}
        </ListState>
    );
}

function Numbers({ totals }: { totals: RoomTotals }) {
    const t = useTranslations('room.admin');
    const locale = useLocale();
    const time = useStudyTime();
    const count = (value: number) => value.toLocaleString(locale);
    const all = [
        ['openRooms', count(totals.openRooms)],
        ['people', count(totals.members)],
        ['present', count(totals.present)],
        ['calling', count(totals.calling)],
        ['strolling', count(totals.strolling)],
        ['openAlleys', count(totals.openAlleys)],
        ['focus', time(totals.focusSeconds)],
        ['waiting', count(totals.openReports)],
    ] as const;
    return (
        <Card className="p-5">
            <dl className="grid flex-1 grid-cols-2 content-around gap-x-4 gap-y-5 sm:grid-cols-4">
                {all.map(([key, value]) => (
                    <div
                        key={key}
                        className="flex flex-col-reverse justify-end gap-0.5"
                    >
                        <dt className="text-muted-foreground text-sm font-semibold">
                            {t(`total.${key}`)}
                        </dt>
                        <dd className="font-heading text-2xl leading-tight font-extrabold">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>
        </Card>
    );
}

/** What calls sent this month, on the way to the two caps. */
function Traffic({ calls }: { calls: RoomTotals['calls'] }) {
    const t = useTranslations('room.admin.calls');
    const locale = useLocale();
    const { mode, estimated, measured, videoCap, audioCap } = calls;
    const used = Math.max(estimated, measured ?? 0);
    const size = (bytes: number) =>
        (bytes / gigabyte).toLocaleString(locale, { maximumFractionDigits: 1 });
    const month = new Date(`${calls.month}T00:00:00Z`).toLocaleDateString(
        locale,
        { timeZone: 'UTC', month: 'numeric', year: 'numeric' },
    );
    return (
        <Card className="gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg">{t('title', { month })}</h2>
                <Badge
                    variant={
                        mode === 'FULL'
                            ? 'secondary'
                            : mode === 'OFF'
                              ? 'destructive'
                              : 'default'
                    }
                >
                    {t(`mode.${mode}`)}
                </Badge>
            </div>
            <p className="font-heading text-2xl font-extrabold">
                {t('used', { used: size(used) })}
            </p>
            <div className="grid gap-2">
                <div
                    role="meter"
                    aria-label={t('title', { month })}
                    aria-valuemin={0}
                    aria-valuemax={audioCap}
                    aria-valuenow={Math.min(used, audioCap)}
                    aria-valuetext={t('used', { used: size(used) })}
                    className="bg-primary/20 relative h-3 overflow-hidden rounded-full"
                >
                    <span
                        className={cn(
                            'bg-primary absolute inset-y-0 left-0 rounded-full',
                            mode === 'AUDIO_ONLY' && 'bg-warning',
                            mode === 'OFF' && 'bg-destructive',
                        )}
                        style={{
                            width: `${Math.min(100, (used / audioCap) * 100)}%`,
                        }}
                    />
                    <span
                        className="bg-foreground absolute inset-y-0 w-0.5"
                        style={{ left: `${(videoCap / audioCap) * 100}%` }}
                    />
                </div>
                <p className="text-muted-foreground text-sm">
                    {t('caps', {
                        video: size(videoCap),
                        audio: size(audioCap),
                    })}
                </p>
                <p className="text-muted-foreground text-sm">
                    {measured === null
                        ? t('onlyEstimated')
                        : t('both', {
                              estimated: size(estimated),
                              measured: size(measured),
                          })}
                </p>
            </div>
        </Card>
    );
}
