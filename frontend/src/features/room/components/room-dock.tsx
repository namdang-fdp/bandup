'use client';

import { ArrowUpRight, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { isAdmin, useAccount } from '@/lib/auth/use-account';
import { useRoomFeatures } from '@/lib/rooms/use-room-features';
import type { Timer } from '../api/study';
import { useRoom, useRoomList } from '../hooks/use-rooms';
import { useClock, useRoomTimer, useStudy } from '../hooks/use-timer';
import { useCall } from '../stores/call';
import { useRoomSession } from '../stores/room-session';
import { clockText } from '../utils/clock';
import { DeviceButton } from './call-buttons';
import { usePhaseText } from './sky-clock';

/** The room in a corner of every other page: what the clock says, and the way back. */
export function RoomDock() {
    const { rooms } = useRoomFeatures();
    const { roomId, alone } = useRoomSession();
    const path = usePathname();
    const { session } = useAccount();
    if (!rooms || isAdmin(session)) return null;
    if (roomId)
        return path === `/rooms/${roomId}` ? null : <OfRoom id={roomId} />;
    return alone && path !== '/rooms/alone' ? <OfOwn /> : null;
}

function OfRoom({ id }: { id: string }) {
    const { data: room } = useRoom(id);
    const { data: timer } = useRoomTimer(id);
    const { data: mine } = useRoomList('MINE');
    const calling = useCall(({ status }) => status !== 'out');
    if (!room) return null;
    return (
        <Dock
            href={`/rooms/${id}`}
            name={room.name}
            timer={timer}
            unread={mine?.find((one) => one.id === id)?.unread ?? 0}
            onLeave={() => useRoomSession.getState().leave()}
        >
            {calling && <DeviceButton source="MIC" small />}
        </Dock>
    );
}

function OfOwn() {
    const t = useTranslations('room.alone');
    const { data: study } = useStudy();
    if (!study || study.timer.status === 'IDLE') return null;
    return <Dock href="/rooms/alone" name={t('title')} timer={study.timer} />;
}

function Dock({
    href,
    name,
    timer,
    unread = 0,
    onLeave,
    children,
}: {
    href: string;
    name: string;
    timer?: Timer;
    unread?: number;
    /** Without it there is nothing to step out of. */
    onLeave?: () => void;
    children?: ReactNode;
}) {
    const t = useTranslations('room.dock');
    return (
        <>
            {/* Room below the page, so its last button can come out from under the dock. */}
            <div aria-hidden className="h-16 shrink-0" />
            <aside
                data-room-dock
                aria-label={t('label')}
                className="bg-card animate-in slide-in-from-bottom-4 fade-in fixed right-4 bottom-4 z-40 flex max-w-[calc(100vw-2rem)] items-center rounded-full border shadow-lg"
            >
                <Link
                    href={href}
                    className="focus-visible:ring-ring/50 hover:bg-accent flex min-w-0 items-center gap-3 rounded-full py-2 pr-4 pl-3 outline-none focus-visible:ring-[3px]"
                >
                    {timer && timer.status !== 'IDLE' && <Time timer={timer} />}
                    <span className="max-w-40 truncate font-bold">{name}</span>
                    {unread > 0 && (
                        <Badge aria-label={t('unread', { count: unread })}>
                            {unread}
                        </Badge>
                    )}
                    <ArrowUpRight
                        aria-hidden
                        className="text-muted-foreground size-4"
                    />
                </Link>
                {children}
                {onLeave && (
                    <Button
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground"
                        aria-label={t('out')}
                        title={t('out')}
                        onClick={onLeave}
                    >
                        <X aria-hidden />
                    </Button>
                )}
            </aside>
        </>
    );
}

function Time({ timer }: { timer: Timer }) {
    const { seconds } = useClock(timer);
    const phase = usePhaseText(timer);
    return (
        <span className="bg-brand-soft text-brand-text flex items-baseline gap-2 rounded-full px-3 py-1">
            <span className="font-mono font-semibold tabular-nums">
                {clockText(seconds)}
            </span>
            <span className="text-xs font-bold max-sm:hidden">{phase}</span>
        </span>
    );
}
