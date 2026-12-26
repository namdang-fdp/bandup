'use client';

import {
    Archive,
    Bell,
    CalendarClock,
    CheckCheck,
    CircleCheck,
    MessageCircle,
    Reply,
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
    PLAN_ENDING: { icon: CalendarClock, tone: 'bg-info-soft text-info' },
    POST_PUBLISHED: { icon: CircleCheck, tone: 'bg-success-soft text-success' },
    POST_RETURNED: { icon: Undo2, tone: 'bg-warning-soft text-warning' },
    POST_REMOVED: { icon: Archive, tone: 'bg-muted text-muted-foreground' },
    POST_COMMENTED: { icon: MessageCircle, tone: 'bg-info-soft text-info' },
    COMMENT_ANSWERED: { icon: Reply, tone: 'bg-info-soft text-info' },
};

/** Where it happened. */
function placeOf({ type, testId, postId, postSlug }: Notification) {
    switch (type) {
        case 'PLAN_ENDING':
            return '/account/plan';
        case 'POST_PUBLISHED':
            return `/blog/${postSlug}`;
        case 'POST_RETURNED':
        case 'POST_REMOVED':
            return `/my/posts/${postId}`;
        case 'POST_COMMENTED':
        case 'COMMENT_ANSWERED':
            return `${testId ? `/practice/${testId}` : `/blog/${postSlug}`}#comments`;
        default:
            return `/my/tests/${testId}`;
    }
}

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
    const { type, title, note, planName, endsAt, occurredAt, read, amount } =
        notification;
    const { icon: Icon, tone } = kinds[type];
    const when = (value: string) => `${text.time(value)}, ${text.date(value)}`;
    return (
        <DropdownMenuItem asChild>
            <Link
                href={placeOf(notification)}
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
                        {type === 'PLAN_ENDING'
                            ? t('type.PLAN_ENDING', {
                                  plan: planName ?? '',
                                  when: when(endsAt ?? occurredAt),
                              })
                            : t(`type.${type}`, {
                                  title: title ?? '',
                                  count: amount,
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
