'use client';

import {
    Armchair,
    CalendarClock,
    ChartColumn,
    Flag,
    KeyRound,
    Plus,
    Search,
    Timer,
    UserRound,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { cn } from '@/lib/utils';
import type { RoomCard } from '../api/rooms';
import {
    useDiscover,
    useJoinRoom,
    useRoomAction,
    useRoomList,
} from '../hooks/use-rooms';
import { useFocusBack } from '../hooks/use-focus-back';
import { useMinute } from '../hooks/use-minute';
import { useToast } from '../hooks/use-toast';
import { toCode } from '../utils/messages';
import { ReportDialog } from './report-dialog';
import { privacyIcons, RoomForm } from './room-form';
import { RoomGate } from './room-gate';

export const RoomsPage = () => (
    <RoomGate>
        <Rooms />
    </RoomGate>
);

function Rooms() {
    const t = useTranslations('room.list');
    const router = useRouter();
    const [creating, create] = useState(false);
    const focusBack = useFocusBack();
    const mine = useRoomList('MINE');
    const invited = useRoomList('INVITED');
    return (
        <Workspace
            wide
            title={t('title')}
            description={t('text')}
            actions={
                <>
                    <Button variant="ghost" asChild>
                        <Link href="/rooms/stats">
                            <ChartColumn aria-hidden />
                            {t('stats')}
                        </Link>
                    </Button>
                    <Button variant="outline" asChild>
                        <Link href="/rooms/alone">
                            <UserRound aria-hidden />
                            {t('alone')}
                        </Link>
                    </Button>
                    <Button onClick={() => create(true)}>
                        <Plus aria-hidden />
                        {t('create')}
                    </Button>
                </>
            }
        >
            {invited.data && invited.data.length > 0 && (
                <Section title={t('invited', { count: invited.data.length })}>
                    <Grid>
                        {invited.data.map((room) => (
                            <InvitedRoom key={room.id} room={room} />
                        ))}
                    </Grid>
                </Section>
            )}
            <Section title={t('mine')}>
                <ListState query={mine} rows={1}>
                    {(rooms) =>
                        rooms.length ? (
                            <Grid>
                                {rooms.map((room) => (
                                    <RoomTile key={room.id} room={room}>
                                        <Button size="sm" asChild>
                                            <Link href={`/rooms/${room.id}`}>
                                                {t('open')}
                                            </Link>
                                        </Button>
                                    </RoomTile>
                                ))}
                            </Grid>
                        ) : (
                            <Card className="enter">
                                <CardContent className="flex flex-wrap items-center gap-4">
                                    <Armchair
                                        aria-hidden
                                        className="text-brand-text size-10"
                                    />
                                    <p className="text-muted-foreground min-w-0 flex-1 basis-60 font-semibold text-pretty">
                                        {t('none')}
                                    </p>
                                </CardContent>
                            </Card>
                        )
                    }
                </ListState>
            </Section>
            <Discover />
            <Dialog open={creating} onOpenChange={create}>
                <DialogContent closeLabel={t('close')} {...focusBack}>
                    <RoomForm
                        onDone={(room) => router.push(`/rooms/${room.id}`)}
                    />
                </DialogContent>
            </Dialog>
        </Workspace>
    );
}

const Section = ({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) => (
    <section className="grid gap-4">
        <h2 className="text-2xl">{title}</h2>
        {children}
    </section>
);

const Grid = ({ children }: { children: React.ReactNode }) => (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{children}</ul>
);

/** A room from outside: what it is about and how many are there. */
export function RoomTile({
    room,
    children,
}: {
    room: RoomCard;
    children: React.ReactNode;
}) {
    const t = useTranslations('room.list');
    const names = useTranslations('room.form.privacies');
    const Icon = privacyIcons[room.privacy];
    return (
        <li className="enter contents">
            <Card className="h-full gap-3 p-5">
                <div className="flex items-start gap-3">
                    <h3 className="font-heading min-w-0 flex-1 text-lg leading-tight font-extrabold break-words">
                        {room.name}
                    </h3>
                    {room.unread > 0 && (
                        <Badge>{t('unread', { count: room.unread })}</Badge>
                    )}
                </div>
                {room.description && (
                    <p className="text-muted-foreground line-clamp-2 text-sm break-words">
                        {room.description}
                    </p>
                )}
                <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                        <Icon aria-hidden className="size-4" />
                        {names(`${room.privacy}.name`)}
                    </span>
                    <span
                        className={cn(
                            'inline-flex items-center gap-1.5',
                            room.present > 0 && 'text-success',
                        )}
                    >
                        <span
                            aria-hidden
                            className="size-2 rounded-full bg-current"
                        />
                        {t('present', { count: room.present })}
                    </span>
                    <span>
                        {t('seats', {
                            members: room.members,
                            max: room.maxMembers,
                        })}
                    </span>
                </p>
                <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                    <Timer aria-hidden className="size-4 shrink-0" />
                    {t('clock', {
                        focus: room.focusMinutes,
                        rest: room.breakMinutes,
                    })}
                </p>
                {room.nextPlanAt && <NextPlan at={room.nextPlanAt} />}
                {room.hostName && (
                    <p className="text-muted-foreground truncate text-sm">
                        {t('host', { name: room.hostName })}
                    </p>
                )}
                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    {children}
                </div>
            </Card>
        </li>
    );
}

function NextPlan({ at }: { at: string }) {
    const t = useTranslations('room.list');
    const locale = useLocale();
    const now = useMinute();
    const date = new Date(at);
    return (
        <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
            <CalendarClock aria-hidden className="size-4 shrink-0" />
            {date.getTime() <= now
                ? t('now')
                : t('next', {
                      time: date.toLocaleString(locale, {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                      }),
                  })}
        </p>
    );
}

/** For rooms the learner has not entered. */
function ReportButton({ room }: { room: RoomCard }) {
    const t = useTranslations('room.list');
    const [open, setOpen] = useState(false);
    const id = `report-${room.id}`;
    return (
        <>
            <Button
                id={id}
                size="icon"
                variant="ghost"
                className="text-muted-foreground ml-auto size-9"
                title={t('report', { name: room.name })}
                aria-label={t('report', { name: room.name })}
                onClick={() => setOpen(true)}
            >
                <Flag aria-hidden />
            </Button>
            {open && (
                <ReportDialog
                    roomId={room.id}
                    target={{ name: room.name }}
                    returnTo={id}
                    onClose={() => setOpen(false)}
                />
            )}
        </>
    );
}

/** Goes in and opens the room. */
export function JoinButton({ room, code }: { room: RoomCard; code?: string }) {
    const t = useTranslations('room.list');
    const router = useRouter();
    const toast = useToast();
    const join = useJoinRoom();
    if (room.joined)
        return (
            <Button size="sm" asChild>
                <Link href={`/rooms/${room.id}`}>{t('open')}</Link>
            </Button>
        );
    return (
        <MorphButton
            size="sm"
            aria-label={t('joinRoom', { name: room.name })}
            phase={join.isPending || join.isSuccess ? 'busy' : 'idle'}
            busyLabel={t('joining')}
            onClick={() =>
                join.mutate(
                    { id: room.id, code },
                    {
                        onSuccess: () => router.push(`/rooms/${room.id}`),
                        onError: toast.error,
                    },
                )
            }
        >
            {t('join')}
        </MorphButton>
    );
}

function InvitedRoom({ room }: { room: RoomCard }) {
    const t = useTranslations('room.list');
    const { session } = useAccount();
    const act = useRoomAction(room.id);
    return (
        <RoomTile room={room}>
            <JoinButton room={room} />
            <Button
                size="sm"
                variant="outline"
                aria-label={t('declineRoom', { name: room.name })}
                disabled={act.isPending}
                onClick={() =>
                    act.mutate({ type: 'dropInvite', userId: session.id })
                }
            >
                {t('decline')}
            </Button>
            <ReportButton room={room} />
        </RoomTile>
    );
}

function Discover() {
    const t = useTranslations('room.list');
    const [typed, type] = useState('');
    const [text, search] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => search(typed.trim()), 300);
        return () => clearTimeout(timer);
    }, [typed]);
    const found = useDiscover(text);
    return (
        <Section title={t('discover')}>
            <div className="grid gap-4 md:grid-cols-2">
                <div
                    role="search"
                    className="focus-within:ring-ring/50 border-input bg-card flex h-12 items-center rounded-full border-2 pl-4 focus-within:ring-[3px]"
                >
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    <Input
                        type="search"
                        value={typed}
                        maxLength={60}
                        aria-label={t('search')}
                        placeholder={t('search')}
                        autoComplete="off"
                        className="h-full border-0 bg-transparent px-3 focus-visible:ring-0"
                        onChange={({ target }) => type(target.value)}
                    />
                </div>
                <EnterCode />
            </div>
            <ListState query={found}>
                {({ pages }) => {
                    const rooms = pages.flatMap((page) => page.rooms);
                    return rooms.length ? (
                        <>
                            <Grid>
                                {rooms.map((room) => (
                                    <RoomTile key={room.id} room={room}>
                                        <JoinButton room={room} />
                                        {!room.joined && (
                                            <ReportButton room={room} />
                                        )}
                                    </RoomTile>
                                ))}
                            </Grid>
                            {found.hasNextPage && (
                                <Button
                                    variant="outline"
                                    className="justify-self-center"
                                    disabled={found.isFetchingNextPage}
                                    onClick={() => void found.fetchNextPage()}
                                >
                                    {t('more')}
                                </Button>
                            )}
                        </>
                    ) : (
                        <p className="text-muted-foreground font-semibold">
                            {t(text ? 'noMatch' : 'nobody')}
                        </p>
                    );
                }}
            </ListState>
        </Section>
    );
}

function EnterCode() {
    const t = useTranslations('room.list');
    const router = useRouter();
    const [typed, type] = useState('');
    const code = toCode(typed);
    return (
        <form
            className="focus-within:ring-ring/50 border-input bg-card flex h-12 items-center rounded-full border-2 pr-1 pl-4 focus-within:ring-[3px]"
            onSubmit={(event) => {
                event.preventDefault();
                if (code) router.push(`/rooms/join/${code}`);
            }}
        >
            <KeyRound
                aria-hidden
                className="text-muted-foreground size-5 shrink-0"
            />
            <Input
                value={typed}
                aria-label={t('code')}
                placeholder={t('code')}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="h-full min-w-0 border-0 bg-transparent px-3 focus-visible:ring-0"
                onChange={({ target }) => type(target.value)}
            />
            <Button type="submit" size="sm" disabled={!code}>
                {t('enter')}
            </Button>
        </form>
    );
}
