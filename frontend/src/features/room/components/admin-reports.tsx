import { DoorClosed, MessageSquareText, UserRound } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Pager, type useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { AdminReport } from '../api/admin';
import { useModeration, useReports } from '../hooks/use-admin-rooms';
import { Confirmed } from './admin-confirm';
import { Nothing } from './admin-nothing';

const icons = {
    ROOM: DoorClosed,
    USER: UserRound,
    MESSAGE: MessageSquareText,
} as const;

/** What is waiting with the oldest first, or what was done about the others. */
export function AdminReports({
    handled,
    filters,
    size,
}: {
    handled: boolean;
    filters: ReturnType<typeof useListFilters>;
    size: number;
}) {
    const t = useTranslations('room.admin');
    const reports = useReports({ handled, page: filters.page, size });
    return (
        <ListState query={reports}>
            {({ data, meta }) =>
                data.length ? (
                    <>
                        <ul
                            aria-busy={reports.isPlaceholderData}
                            className="grid gap-4"
                        >
                            {data.map((report) => (
                                <Row key={report.id} report={report} />
                            ))}
                        </ul>
                        <Pager
                            filters={filters}
                            total={meta.total}
                            size={size}
                        />
                    </>
                ) : (
                    <Nothing>{t(handled ? 'noHandled' : 'noReports')}</Nothing>
                )
            }
        </ListState>
    );
}

function Row({ report }: { report: AdminReport }) {
    const t = useTranslations('room.admin');
    const reasons = useTranslations('room.report.reasons');
    const locale = useLocale();
    const act = useModeration();
    const { id, kind, person, status } = report;
    const Icon = icons[kind];
    const name = person?.displayName ?? t('nobody');
    const time = (value: string) =>
        new Date(value).toLocaleString(locale, {
            dateStyle: 'short',
            timeStyle: 'short',
        });
    const handle = (next: AdminReport['status']) =>
        act.mutate({ type: 'handle', reportId: id, status: next });
    return (
        <li>
            <Card className="gap-4 p-5">
                <div className="flex flex-wrap items-start gap-3">
                    <Icon
                        aria-hidden
                        className="text-muted-foreground mt-0.5 size-5 shrink-0"
                    />
                    <div className="grid min-w-0 flex-1 basis-60 gap-1">
                        <h2 className="text-lg break-words">
                            {t(`about.${kind}`, {
                                name,
                                room: report.alley
                                    ? t('theAlley')
                                    : report.roomName,
                            })}
                        </h2>
                        {person?.alleyLocked && (
                            <p className="text-sm font-bold">{t('silenced')}</p>
                        )}
                        <p className="text-muted-foreground text-sm">
                            {t('sentBy', {
                                name: report.reporterName ?? t('forgotten'),
                                time: time(report.createdAt),
                            })}
                        </p>
                    </div>
                    <Badge
                        variant={
                            status === 'OPEN' ? 'destructive' : 'secondary'
                        }
                    >
                        {reasons(report.reason)}
                    </Badge>
                </div>
                {report.messageText && (
                    <blockquote className="bg-muted rounded-2xl px-4 py-3 break-words whitespace-pre-wrap">
                        {report.messageText}
                        {!report.messageShown && (
                            <footer className="text-muted-foreground mt-1 text-sm">
                                {t('messageGone')}
                            </footer>
                        )}
                    </blockquote>
                )}
                {report.note && (
                    <p className="break-words whitespace-pre-wrap">
                        <b>{t('note')}</b> {report.note}
                    </p>
                )}
                {report.handledAt && (
                    <p className="text-muted-foreground text-sm">
                        {t(`handled.${status as 'RESOLVED'}`, {
                            name: report.handledByName ?? t('nobody'),
                            time: time(report.handledAt),
                        })}
                    </p>
                )}
                <div className="flex flex-wrap gap-2">
                    {report.messageShown && (
                        <Confirmed
                            title={t('deleteTitle', { name })}
                            text={t('deleteText')}
                            action={{ type: 'deleteMessage', reportId: id }}
                        >
                            {t('delete')}
                        </Confirmed>
                    )}
                    {person &&
                        (person.callLocked ? (
                            <Button
                                size="sm"
                                variant="outline"
                                aria-label={`${t('unlock')}: ${name}`}
                                disabled={act.isPending}
                                onClick={() =>
                                    act.mutate({
                                        type: 'unlock',
                                        userId: person.userId,
                                    })
                                }
                            >
                                {t('unlock')}
                            </Button>
                        ) : (
                            <Confirmed
                                title={t('lockTitle', { name })}
                                text={t('lockText')}
                                action={{ type: 'lock', userId: person.userId }}
                            >
                                {t('lock')}
                            </Confirmed>
                        ))}
                    {report.roomOpen && !report.alley && (
                        <Confirmed
                            title={t('closeTitle', { name: report.roomName })}
                            text={t('closeText')}
                            action={{ type: 'close', roomId: report.roomId }}
                        >
                            {t('close')}
                        </Confirmed>
                    )}
                    <span className="flex-1" />
                    {status === 'OPEN' ? (
                        <>
                            <Button
                                size="sm"
                                variant="ghost"
                                disabled={act.isPending}
                                onClick={() => handle('DISMISSED')}
                            >
                                {t('dismiss')}
                            </Button>
                            <Button
                                size="sm"
                                disabled={act.isPending}
                                onClick={() => handle('RESOLVED')}
                            >
                                {t('resolve')}
                            </Button>
                        </>
                    ) : (
                        <Button
                            size="sm"
                            variant="ghost"
                            disabled={act.isPending}
                            onClick={() => handle('OPEN')}
                        >
                            {t('reopen')}
                        </Button>
                    )}
                </div>
            </Card>
        </li>
    );
}
