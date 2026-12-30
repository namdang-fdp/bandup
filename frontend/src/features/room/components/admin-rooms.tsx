'use client';

import { Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Workspace } from '@/components/workspace';
import type { AdminRoom } from '../api/admin';
import {
    useAdminRooms,
    useCallLocks,
    useModeration,
} from '../hooks/use-admin-rooms';
import { AdminAlleys } from './admin-alleys';
import { Confirmed } from './admin-confirm';
import { Nothing } from './admin-nothing';
import { AdminReports } from './admin-reports';
import { AdminTotals } from './admin-totals';

type View = 'reports' | 'handled' | 'rooms' | 'alleys' | 'locks';
const views: View[] = ['reports', 'handled', 'rooms', 'alleys', 'locks'];
const pageSize = 20;

/** Reports, rooms and calls. Nobody reads a chat here, only messages somebody reported. */
export function AdminRooms() {
    const t = useTranslations('room.admin');
    const filters = useListFilters();
    const view = known(filters.params.get('view'), views) ?? 'reports';
    return (
        <Workspace wide title={t('title')} description={t('text')}>
            <AdminTotals />
            <Segments
                className="justify-self-start"
                label={t('views')}
                value={view}
                items={views.map((value) => ({
                    value,
                    text: t(`view.${value}`),
                }))}
                onChange={(next) =>
                    filters.clear(next === 'reports' ? {} : { view: next })
                }
            />
            {view === 'rooms' ? (
                <Rooms filters={filters} />
            ) : view === 'alleys' ? (
                <AdminAlleys />
            ) : view === 'locks' ? (
                <Locks />
            ) : (
                <AdminReports
                    key={view}
                    handled={view === 'handled'}
                    filters={filters}
                    size={pageSize}
                />
            )}
        </Workspace>
    );
}

function Rooms({ filters }: { filters: ReturnType<typeof useListFilters> }) {
    const t = useTranslations('room.admin');
    const closed = filters.params.get('closed') === '1';
    const list = useAdminRooms({
        q: filters.title.slice(0, 60) || undefined,
        status: closed ? 'CLOSED' : 'OPEN',
        page: filters.page,
        size: pageSize,
    });
    return (
        <>
            <div className="flex flex-wrap items-center gap-3">
                <Segments
                    label={t('state')}
                    value={closed ? 'CLOSED' : 'OPEN'}
                    items={[
                        { value: 'OPEN', text: t('open') },
                        { value: 'CLOSED', text: t('closed') },
                    ]}
                    onChange={(next) =>
                        filters.filter({
                            closed: next === 'CLOSED' ? '1' : undefined,
                        })
                    }
                />
                <div
                    role="search"
                    className="bg-card focus-within:ring-ring/50 flex h-11 min-w-64 flex-1 items-center rounded-full pl-4 shadow-sm focus-within:ring-[3px] md:max-w-xs"
                >
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    <Input
                        type="search"
                        value={filters.typed}
                        maxLength={60}
                        aria-label={t('search')}
                        placeholder={t('search')}
                        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 focus-visible:ring-0"
                        onChange={({ target }) => filters.search(target.value)}
                    />
                </div>
            </div>
            <ListState query={list}>
                {({ data: rooms, meta }) =>
                    rooms.length ? (
                        <>
                            <Card aria-busy={list.isPlaceholderData}>
                                <CardContent>
                                    <RoomTable rooms={rooms} />
                                </CardContent>
                            </Card>
                            <Pager
                                filters={filters}
                                total={meta.total}
                                size={pageSize}
                            />
                        </>
                    ) : (
                        <Nothing>{t('noRooms')}</Nothing>
                    )
                }
            </ListState>
        </>
    );
}

function RoomTable({ rooms }: { rooms: AdminRoom[] }) {
    const t = useTranslations('room.admin');
    const names = useTranslations('room.form.privacies');
    const locale = useLocale();
    return (
        <Table className="text-[0.9375rem]">
            <TableHeader>
                <TableRow>
                    <TableHead>{t('room')}</TableHead>
                    <TableHead>{t('host')}</TableHead>
                    <TableHead>{t('members')}</TableHead>
                    <TableHead>{t('active')}</TableHead>
                    <TableHead>
                        <span className="sr-only">{t('actions')}</span>
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rooms.map((room) => (
                    <TableRow key={room.id}>
                        <TableCell className="max-w-80 min-w-48 whitespace-normal">
                            <span className="block font-bold break-words">
                                {room.name}
                            </span>
                            {room.description && (
                                <span className="text-muted-foreground line-clamp-2 text-sm break-words">
                                    {room.description}
                                </span>
                            )}
                            <span className="mt-1 flex flex-wrap gap-1.5">
                                <Badge variant="secondary">
                                    {names(`${room.privacy}.name`)}
                                </Badge>
                                {room.openReports > 0 && (
                                    <Badge variant="destructive">
                                        {t('openReports', {
                                            count: room.openReports,
                                        })}
                                    </Badge>
                                )}
                            </span>
                        </TableCell>
                        <TableCell>{room.hostName ?? t('nobody')}</TableCell>
                        <TableCell className="tabular-nums">
                            {t('seats', {
                                members: room.members,
                                max: room.maxMembers,
                                present: room.present,
                            })}
                        </TableCell>
                        <TableCell>
                            <time dateTime={room.lastActiveAt}>
                                {new Date(room.lastActiveAt).toLocaleString(
                                    locale,
                                    { dateStyle: 'short', timeStyle: 'short' },
                                )}
                            </time>
                        </TableCell>
                        <TableCell>
                            {room.status === 'OPEN' && (
                                <Confirmed
                                    title={t('closeTitle', { name: room.name })}
                                    text={t('closeText')}
                                    action={{ type: 'close', roomId: room.id }}
                                >
                                    {t('close')}
                                </Confirmed>
                            )}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

function Locks() {
    const t = useTranslations('room.admin');
    const locale = useLocale();
    const locks = useCallLocks();
    const act = useModeration();
    return (
        <ListState query={locks}>
            {(list) =>
                list.length ? (
                    <Card>
                        <CardContent>
                            <ul className="grid gap-4">
                                {list.map((lock) => {
                                    const name =
                                        lock.displayName ?? t('nobody');
                                    return (
                                        <li
                                            key={lock.userId}
                                            className="flex flex-wrap items-center gap-3"
                                        >
                                            <div className="min-w-0 flex-1 basis-60">
                                                <p className="font-bold break-words">
                                                    {name}
                                                </p>
                                                <p className="text-muted-foreground text-sm">
                                                    {t(
                                                        lock.automatic
                                                            ? 'lockedByReports'
                                                            : 'lockedBy',
                                                        {
                                                            name:
                                                                lock.lockedByName ??
                                                                t('nobody'),
                                                            date: new Date(
                                                                lock.createdAt,
                                                            ).toLocaleDateString(
                                                                locale,
                                                            ),
                                                        },
                                                    )}
                                                </p>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                aria-label={`${t('unlock')}: ${name}`}
                                                disabled={act.isPending}
                                                onClick={() =>
                                                    act.mutate({
                                                        type: 'unlock',
                                                        userId: lock.userId,
                                                    })
                                                }
                                            >
                                                {t('unlock')}
                                            </Button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </CardContent>
                    </Card>
                ) : (
                    <Nothing>{t('noLocks')}</Nothing>
                )
            }
        </ListState>
    );
}
