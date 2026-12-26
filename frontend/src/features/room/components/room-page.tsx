'use client';

import {
    DoorOpen,
    Flag,
    LogOut,
    MoreHorizontal,
    Settings,
    UserRoundPlus,
    WifiOff,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ErrorScreen } from '@/components/error-screen';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { StatusScreen } from '@/components/status-screen';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Workspace } from '@/components/workspace';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { Room } from '../api/rooms';
import { useFocusBack } from '../hooks/use-focus-back';
import { useLeaveRoom } from '../hooks/use-leave-room';
import { useRoom, useRoomList } from '../hooks/use-rooms';
import { useRoomTimer } from '../hooks/use-timer';
import { useLive, useRoomSession } from '../stores/room-session';
import { CallCard } from './call-card';
import { ChatCard } from './chat-card';
import { ClockCard } from './clock-card';
import { InvitePanel } from './invite-panel';
import { PeopleCard } from './people-card';
import { PlansCard } from './plans-card';
import { RankingCard } from './ranking-card';
import { ReportDialog } from './report-dialog';
import { RoomGate } from './room-gate';
import { RoomSettings } from './room-settings';
import { SpaceCard } from './space-card';
import { TasksCard } from './tasks-card';

export const RoomPage = ({ id }: { id: string }) => (
    <RoomGate>
        <Open id={id} />
    </RoomGate>
);

function Open({ id }: { id: string }) {
    const t = useTranslations('room');
    const message = useErrorMessage();
    const { data: room, error } = useRoom(id);
    if (error instanceof ApiError && error.status === 404)
        return (
            <StatusScreen
                embedded
                mood="wow"
                title={t('page.gone')}
                text={t('page.goneText')}
            >
                <Button asChild>
                    <Link href="/rooms">{t('list.title')}</Link>
                </Button>
            </StatusScreen>
        );
    if (error && !room)
        return <ErrorScreen text={message(error)} home="/rooms" />;
    if (!room)
        return (
            <div aria-busy className="p-8">
                <Skeleton className="h-96 rounded-3xl" />
            </div>
        );
    return <Inside room={room} />;
}

type Tab = 'study' | 'chat' | 'people';
const menuId = 'room-menu';

function Inside({ room }: { room: Room }) {
    const t = useTranslations('room.page');
    const enter = useRoomSession((session) => session.enter);
    const leave = useLeaveRoom(room.id);
    const timer = useRoomTimer(room.id);
    const router = useRouter();
    const menu = useRef<HTMLButtonElement>(null);
    const focusBack = useFocusBack(menu);
    const [dialog, open] = useState<'invite' | 'settings' | 'report' | null>(
        null,
    );
    const [leaving, setLeaving] = useState(false);
    // Phones show one part at a time, wide screens all of them.
    const [tab, setTab] = useState<Tab>('study');
    const wide = useWide();
    const { data: mine } = useRoomList('MINE');
    const unread = mine?.find(({ id }) => id === room.id)?.unread ?? 0;
    useEffect(() => enter(room.id), [enter, room.id]);
    const on = (...tabs: Tab[]) => (tabs.includes(tab) ? '' : 'max-lg:hidden');
    return (
        <Workspace
            wide
            title={room.name}
            description={room.description}
            back={{ href: '/rooms', text: t('back') }}
            actions={
                <>
                    <Button variant="outline" onClick={() => open('invite')}>
                        <UserRoundPlus aria-hidden />
                        {t('invite')}
                    </Button>
                    <Button
                        variant="ghost"
                        title={t('outHint')}
                        onClick={() => {
                            useRoomSession.getState().leave();
                            router.push('/rooms');
                        }}
                    >
                        <DoorOpen aria-hidden />
                        {t('out')}
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                id={menuId}
                                ref={menu}
                                variant="ghost"
                                size="icon"
                                aria-label={t('more')}
                            >
                                <MoreHorizontal aria-hidden />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            aria-labelledby={menuId}
                        >
                            {room.host && (
                                <DropdownMenuItem
                                    onSelect={() => open('settings')}
                                >
                                    <Settings aria-hidden />
                                    {t('settings')}
                                </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onSelect={() => setLeaving(true)}>
                                <LogOut aria-hidden />
                                {t('leave')}
                            </DropdownMenuItem>
                            {!room.host && (
                                <DropdownMenuItem
                                    onSelect={() => open('report')}
                                >
                                    <Flag aria-hidden />
                                    {t('report')}
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </>
            }
        >
            <ConnectionNotice />
            <Segments
                className="lg:hidden"
                label={t('parts')}
                value={tab}
                items={[
                    { value: 'study', text: t('study') },
                    {
                        value: 'chat',
                        text:
                            unread && tab !== 'chat'
                                ? t('chatUnread', { count: unread })
                                : t('chat'),
                    },
                    { value: 'people', text: t('people') },
                ]}
                onChange={setTab}
            />
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(20rem,1fr)]">
                <div className="grid min-w-0 gap-6">
                    <div className={on('study')}>
                        <ListState query={timer} rows={1}>
                            {(data) => (
                                <ClockCard roomId={room.id} timer={data} />
                            )}
                        </ListState>
                    </div>
                    <div className={cn('empty:hidden', on('people'))}>
                        <CallCard room={room} />
                    </div>
                    <ChatCard
                        roomId={room.id}
                        host={room.host}
                        visible={wide || tab === 'chat'}
                        className={cn(
                            'h-[70svh] min-h-96 lg:h-[34rem]',
                            on('chat'),
                        )}
                    />
                </div>
                <div className="grid min-w-0 gap-6">
                    <div className={on('people')}>
                        <PeopleCard room={room} />
                    </div>
                    <div className={on('study')}>
                        <PlansCard room={room} />
                    </div>
                    <div className={on('study')}>
                        <TasksCard roomId={room.id} />
                    </div>
                    <div className={on('people')}>
                        <RankingCard roomId={room.id} />
                    </div>
                    <div className={on('study')}>
                        <SpaceCard />
                    </div>
                </div>
            </div>
            {dialog === 'report' && (
                <ReportDialog
                    roomId={room.id}
                    target={{ name: room.name }}
                    returnTo={menuId}
                    onClose={() => open(null)}
                />
            )}
            <Dialog
                open={dialog === 'invite' || dialog === 'settings'}
                onOpenChange={() => open(null)}
            >
                <DialogContent closeLabel={t('close')} {...focusBack}>
                    {dialog === 'invite' && <InvitePanel room={room} />}
                    {dialog === 'settings' && (
                        <RoomSettings room={room} onDone={() => open(null)} />
                    )}
                </DialogContent>
            </Dialog>
            <AlertDialog open={leaving} onOpenChange={setLeaving}>
                <AlertDialogContent
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        menu.current?.focus();
                    }}
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle className="break-words">
                            {t('leaveTitle', { name: room.name })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('leaveText')} {room.host && t('leaveHost')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => leave.mutate()}>
                            {t('leave')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Workspace>
    );
}

function useWide() {
    const [wide, setWide] = useState(false);
    useEffect(() => {
        const query = matchMedia('(min-width: 64rem)');
        const read = () => setWide(query.matches);
        read();
        query.addEventListener('change', read);
        return () => query.removeEventListener('change', read);
    }, []);
    return wide;
}

/** Only when something is wrong for longer than a moment. */
export function ConnectionNotice() {
    const t = useTranslations('room.page');
    const state = useLive((live) => live.state);
    const reconnect = useLive((live) => live.reconnect);
    if (state !== 'waiting' && state !== 'replaced') return null;
    return (
        <div
            role="status"
            className="bg-warning-soft text-warning animate-in fade-in flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold"
        >
            <WifiOff aria-hidden className="size-5" />
            <p className="min-w-0 flex-1">
                {t(state === 'waiting' ? 'reconnecting' : 'elsewhere')}
            </p>
            {state === 'replaced' && (
                <Button size="sm" variant="outline" onClick={reconnect}>
                    {t('useHere')}
                </Button>
            )}
        </div>
    );
}
