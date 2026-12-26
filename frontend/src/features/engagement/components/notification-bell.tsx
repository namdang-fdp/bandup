'use client';

import {
    AlarmClock,
    Archive,
    Armchair,
    Bell,
    CalendarClock,
    CheckCheck,
    CircleCheck,
    Undo2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { FormError } from '@/components/form-error';
import { useExamText } from '@/components/exam/exam-labels';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarMenuButton, useSidebar } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { useUnread } from '@/lib/notifications/use-unread';
import { cn } from '@/lib/utils';
import type { Notification } from '../api/notifications';
import { useMarkRead, useNotifications } from '../hooks/use-notifications';

const kinds = {
    TEST_PUBLISHED: { icon: CircleCheck, tone: 'bg-success-soft text-success' },
    TEST_RETURNED: { icon: Undo2, tone: 'bg-warning-soft text-warning' },
    TEST_ARCHIVED: { icon: Archive, tone: 'bg-muted text-muted-foreground' },
    PACKAGE_PUBLISHED: {
        icon: CircleCheck,
        tone: 'bg-success-soft text-success',
    },
    PACKAGE_RETURNED: { icon: Undo2, tone: 'bg-warning-soft text-warning' },
    PACKAGE_RETRACTED: {
        icon: Archive,
        tone: 'bg-muted text-muted-foreground',
    },
    PLAN_ENDING: { icon: CalendarClock, tone: 'bg-info-soft text-info' },
    ROOM_INVITATION: { icon: Armchair, tone: 'bg-accent text-brand-text' },
    STUDY_REMINDER: { icon: AlarmClock, tone: 'bg-info-soft text-info' },
};

/** The bell of the sidebar, next to the account menu. */
export function NotificationBell() {
    const t = useTranslations('notifications');
    const unread = useUnread();
    const { state, isMobile } = useSidebar();
    const narrow = state === 'collapsed' && !isMobile;
    const count = unread > 99 ? '99+' : unread;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                    aria-label={
                        unread
                            ? t('titleUnread', { count: unread })
                            : t('title')
                    }
                    className="hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent h-12 gap-3 rounded-full pr-4 text-[0.9375rem] font-bold group-data-[collapsible=icon]:size-12!"
                >
                    <span className="relative grid size-8 shrink-0 place-items-center">
                        <Bell className="size-5" />
                        {narrow && unread > 0 && (
                            <span className="bg-primary text-primary-foreground absolute -top-1 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-extrabold tabular-nums">
                                {count}
                            </span>
                        )}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-left transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0 motion-reduce:transition-none">
                        {t('title')}
                    </span>
                    {!narrow && unread > 0 && (
                        <span className="bg-primary text-primary-foreground grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-extrabold tabular-nums">
                            {count}
                        </span>
                    )}
                </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                side={narrow ? 'right' : 'top'}
                align={narrow ? 'end' : 'start'}
                sideOffset={12}
                collisionPadding={12}
                className="w-[min(24rem,calc(100vw-1.5rem))]"
            >
                <List />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** Mounted while the menu is open, so each opening reads the list again. */
function List() {
    const t = useTranslations('notifications');
    const message = useErrorMessage();
    const unread = useUnread();
    const list = useNotifications();
    const read = useMarkRead();
    return (
        <>
            <DropdownMenuLabel>{t('title')}</DropdownMenuLabel>
            {unread > 0 && (
                <DropdownMenuItem
                    disabled={read.isPending}
                    onSelect={(event) => {
                        // Stays open, so the change can be seen.
                        event.preventDefault();
                        read.mutate(undefined);
                    }}
                >
                    <CheckCheck />
                    {t('readAll')}
                </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            {read.error && <FormError>{message(read.error)}</FormError>}
            {list.data?.map((one) => (
                <Row
                    key={one.id}
                    notification={one}
                    onOpen={() => !one.read && read.mutate(one.id)}
                />
            ))}
            {list.data?.length === 0 && (
                <p className="text-muted-foreground px-3 py-6 text-center text-sm font-semibold text-pretty">
                    {t('empty')}
                </p>
            )}
            {list.isPending && (
                <div aria-busy className="grid gap-2 p-2">
                    <span className="sr-only">{t('loading')}</span>
                    {[0, 1, 2].map((row) => (
                        <Skeleton key={row} className="h-14 rounded-xl" />
                    ))}
                </div>
            )}
            {list.error && <FormError>{message(list.error)}</FormError>}
            {(list.error || list.hasNextPage) && (
                <DropdownMenuItem
                    className="text-brand-text justify-center"
                    disabled={list.isFetching}
                    onSelect={(event) => {
                        event.preventDefault();
                        void (list.isFetchNextPageError || !list.error
                            ? list.fetchNextPage()
                            : list.refetch());
                    }}
                >
                    {t(list.error ? 'retry' : 'more')}
                </DropdownMenuItem>
            )}
        </>
    );
}

/** Invitations wait in the list of rooms; a member can go right in. */
function target({ type, testId, packageId, roomId }: Notification) {
    switch (type) {
        case 'PLAN_ENDING':
            return '/account/plan';
        case 'ROOM_INVITATION':
            return '/rooms';
        case 'STUDY_REMINDER':
            return `/rooms/${roomId}`;
        case 'PACKAGE_PUBLISHED':
        case 'PACKAGE_RETURNED':
        case 'PACKAGE_RETRACTED':
            return `/my/packages/${packageId}`;
        default:
            return `/my/tests/${testId}`;
    }
}

function Row({
    notification,
    onOpen,
}: {
    notification: Notification;
    onOpen: () => void;
}) {
    const t = useTranslations('notifications');
    const text = useExamText();
    const { setOpenMobile } = useSidebar();
    const { type, note, occurredAt, read } = notification;
    const { icon: Icon, tone } = kinds[type];
    const when = (value: string) => `${text.time(value)}, ${text.date(value)}`;
    return (
        <DropdownMenuItem asChild>
            <Link
                href={target(notification)}
                className="items-start gap-3"
                onClick={() => {
                    onOpen();
                    setOpenMobile(false);
                }}
            >
                <span
                    className={cn(
                        'grid size-9 shrink-0 place-items-center rounded-full',
                        tone,
                    )}
                >
                    <Icon className="text-current" />
                </span>
                <span className="grid min-w-0 flex-1 gap-0.5">
                    <span
                        className={cn(
                            'leading-snug break-words',
                            read && 'font-semibold',
                        )}
                    >
                        {t(`type.${type}`, {
                            title: notification.title ?? '',
                            count: notification.itemCount ?? 0,
                            plan: notification.planName ?? '',
                            room: notification.roomName ?? '',
                            person: notification.personName ?? '',
                            when: when(
                                notification.startsAt ??
                                    notification.endsAt ??
                                    occurredAt,
                            ),
                        })}
                    </span>
                    {note && (
                        <span className="text-muted-foreground line-clamp-2 text-sm font-semibold break-words">
                            {note}
                        </span>
                    )}
                    <span className="text-muted-foreground text-xs font-semibold tabular-nums">
                        {when(occurredAt)}
                    </span>
                </span>
                {!read && (
                    <span className="bg-primary mt-1.5 size-2.5 shrink-0 rounded-full">
                        <span className="sr-only">{t('unread')}</span>
                    </span>
                )}
            </Link>
        </DropdownMenuItem>
    );
}
