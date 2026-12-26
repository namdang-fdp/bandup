'use client';

import {
    CalendarClock,
    DoorOpen,
    Flag,
    LogOut,
    MessageCircle,
    MoreHorizontal,
    Settings,
    UserRoundPlus,
    Users,
    WifiOff,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ErrorScreen } from '@/components/error-screen';
import { LearnerAvatar } from '@/components/learner-avatar';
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
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import type { Room, RoomPerson } from '../api/rooms';
import { useRoomCall } from '../hooks/use-call';
import { useFocusBack } from '../hooks/use-focus-back';
import { useLeaveRoom } from '../hooks/use-leave-room';
import { usePeople, useRoom, useRoomList } from '../hooks/use-rooms';
import { useRoomTimer } from '../hooks/use-timer';
import { useCall } from '../stores/call';
import { useLive, useRoomSession } from '../stores/room-session';
import { CallDoor } from './call-door';
import { CallControls, CallNotice, CallStage, StageNotice } from './call-stage';
import { ChatPanel } from './chat-panel';
import { InvitePanel } from './invite-panel';
import { PeoplePanel } from './people-panel';
import { PlansPanel } from './plans-panel';
import { Ranking } from './ranking';
import { ReportDialog } from './report-dialog';
import { RoomGate } from './room-gate';
import { RoomSettings } from './room-settings';
import { SceneButton } from './scene-button';
import {
    spaceTool,
    StudyScreen,
    StudyWait,
    tasksTool,
    type Tool,
} from './study-screen';

export const RoomPage = ({ id }: { id: string }) => (
    <RoomGate wait={<StudyWait />}>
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
    if (!room) return <StudyWait />;
    return <Inside room={room} />;
}

const menuId = 'room-menu';

function Inside({ room }: { room: Room }) {
    const t = useTranslations('room');
    const enter = useRoomSession((session) => session.enter);
    const leave = useLeaveRoom(room.id);
    const { data: timer } = useRoomTimer(room.id);
    const { data: people } = usePeople(room.id);
    const { data: call } = useRoomCall(room.id);
    const calling = useCall(
        ({ status, roomId }) => status !== 'out' && roomId === room.id,
    );
    const router = useRouter();
    const menu = useRef<HTMLButtonElement>(null);
    const focusBack = useFocusBack(menu);
    const [dialog, open] = useState<'invite' | 'settings' | 'report' | null>(
        null,
    );
    const [leaving, setLeaving] = useState(false);
    const [atDoor, setAtDoor] = useState(false);
    const [big, setBig] = useState(false);
    const { data: mine } = useRoomList('MINE');
    const unread = mine?.find(({ id }) => id === room.id)?.unread ?? 0;
    useEffect(() => enter(room.id), [enter, room.id]);
    const present = people?.filter(({ present }) => present) ?? [];
    const tools: Tool[] = [
        {
            name: 'people',
            side: 'top',
            title: t('people.title', { count: present.length }),
            icon: Users,
            face: present.length > 0 && <Faces people={present} />,
            content: () => (
                <div className="grid gap-7">
                    {room.description && (
                        <p className="text-muted-foreground break-words">
                            {room.description}
                        </p>
                    )}
                    <PeoplePanel room={room} onInvite={() => open('invite')} />
                    <Ranking roomId={room.id} />
                </div>
            ),
        },
        spaceTool(t('space.title')),
        tasksTool(t('tasks.title'), room.id),
        {
            name: 'plans',
            side: 'left',
            title: t('plans.title'),
            icon: CalendarClock,
            content: () => <PlansPanel room={room} />,
        },
        {
            name: 'chat',
            side: 'right',
            title: t('chat.title'),
            icon: MessageCircle,
            count: unread,
            label: unread
                ? t('page.chatUnread', { count: unread })
                : t('chat.title'),
            fills: true,
            content: (visible) => (
                <ChatPanel
                    roomId={room.id}
                    host={room.host}
                    visible={visible}
                />
            ),
        },
    ];
    return (
        <StudyScreen
            title={room.name}
            back={t('page.back')}
            roomId={room.id}
            timer={timer}
            tools={tools}
            notice={
                <>
                    <ConnectionNotice />
                    {call && (
                        <CallNotice
                            call={call}
                            inside={calling}
                            onDoor={() => setAtDoor(true)}
                        />
                    )}
                </>
            }
            call={
                call && {
                    big: calling && big,
                    stage: calling && (
                        <CallStage room={room} call={call} big={big} />
                    ),
                    controls: calling && (
                        <CallControls call={call} big={big} onBig={setBig} />
                    ),
                    door: !calling && (
                        <CallDoor
                            roomId={room.id}
                            call={call}
                            open={atDoor}
                            onOpen={setAtDoor}
                        />
                    ),
                }
            }
            menu={
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SceneButton
                            id={menuId}
                            ref={menu}
                            look="bare"
                            size="icon"
                            aria-label={t('page.more')}
                        >
                            <MoreHorizontal aria-hidden className="size-5" />
                        </SceneButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" aria-labelledby={menuId}>
                        <DropdownMenuItem onSelect={() => open('invite')}>
                            <UserRoundPlus aria-hidden />
                            {t('page.invite')}
                        </DropdownMenuItem>
                        {room.host && (
                            <DropdownMenuItem onSelect={() => open('settings')}>
                                <Settings aria-hidden />
                                {t('page.settings')}
                            </DropdownMenuItem>
                        )}
                        {!room.host && (
                            <DropdownMenuItem onSelect={() => open('report')}>
                                <Flag aria-hidden />
                                {t('page.report')}
                            </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            title={t('page.outHint')}
                            onSelect={() => {
                                useRoomSession.getState().leave();
                                router.push('/rooms');
                            }}
                        >
                            <DoorOpen aria-hidden />
                            {t('page.out')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setLeaving(true)}>
                            <LogOut aria-hidden />
                            {t('page.leave')}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            }
        >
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
                <DialogContent closeLabel={t('page.close')} {...focusBack}>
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
                            {t('page.leaveTitle', { name: room.name })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('page.leaveText')}{' '}
                            {room.host && t('page.leaveHost')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('page.keep')}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => leave.mutate()}>
                            {t('page.leave')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </StudyScreen>
    );
}

/** Who is here right now, as a button. A phone keeps the room for the name of the room. */
function Faces({ people }: { people: RoomPerson[] }) {
    const more = (shown: number, when: string) =>
        people.length > shown && (
            <span
                className={cn(
                    'bg-foreground relative grid h-8 min-w-8 place-items-center rounded-full px-1.5 text-xs tabular-nums ring-2 ring-white/80',
                    when,
                )}
            >
                +{people.length - shown}
            </span>
        );
    return (
        <span className="flex items-center -space-x-2">
            {people.slice(0, 3).map(({ userId, avatarUrl }, i) => (
                <LearnerAvatar
                    key={userId}
                    id={userId}
                    url={avatarUrl}
                    // The list of people renews links, this only shows what it has.
                    read={async () => null}
                    size={32}
                    className={cn(
                        'size-8 rounded-full ring-2 ring-white/80',
                        i > 0 && 'max-sm:hidden',
                    )}
                />
            ))}
            {more(1, 'sm:hidden')}
            {more(3, 'max-sm:hidden')}
        </span>
    );
}

/** Only when something is wrong for longer than a moment. */
function ConnectionNotice() {
    const t = useTranslations('room.page');
    const state = useLive((live) => live.state);
    const reconnect = useLive((live) => live.reconnect);
    if (state !== 'waiting' && state !== 'replaced') return null;
    return (
        <StageNotice icon={<WifiOff aria-hidden />}>
            <p className="min-w-0 flex-1">
                {t(state === 'waiting' ? 'reconnecting' : 'elsewhere')}
            </p>
            {state === 'replaced' && (
                <SceneButton
                    look="solid"
                    size="sm"
                    className="-my-1"
                    onClick={reconnect}
                >
                    {t('useHere')}
                </SceneButton>
            )}
        </StageNotice>
    );
}
