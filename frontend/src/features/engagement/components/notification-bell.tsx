'use client';

import {
    AlarmClock,
    Archive,
    Armchair,
    Bell,
    CalendarClock,
    CheckCheck,
    CircleCheck,
    MessageCircle,
    Mic,
    Reply,
    Undo2,
} from 'lucide-react';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { useExamText } from '@/components/exam/exam-labels';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { useSidebar } from '@/components/ui/sidebar';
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
    DECK_PUBLISHED: { icon: CircleCheck, tone: 'bg-success-soft text-success' },
    DECK_RETURNED: { icon: Undo2, tone: 'bg-warning-soft text-warning' },
    DECK_ARCHIVED: { icon: Archive, tone: 'bg-muted text-muted-foreground' },
    PLAN_ENDING: { icon: CalendarClock, tone: 'bg-info-soft text-info' },
    POST_PUBLISHED: { icon: CircleCheck, tone: 'bg-success-soft text-success' },
    POST_RETURNED: { icon: Undo2, tone: 'bg-warning-soft text-warning' },
    POST_REMOVED: { icon: Archive, tone: 'bg-muted text-muted-foreground' },
    POST_COMMENTED: { icon: MessageCircle, tone: 'bg-info-soft text-info' },
    COMMENT_ANSWERED: { icon: Reply, tone: 'bg-info-soft text-info' },
    ROOM_INVITATION: { icon: Armchair, tone: 'bg-accent text-brand-text' },
    STUDY_REMINDER: { icon: AlarmClock, tone: 'bg-info-soft text-info' },
    SPEAKING_EARNED: { icon: Mic, tone: 'bg-success-soft text-success' },
};

/** Where it happened. */
function placeOf({
    type,
    testId,
    packageId,
    deckId,
    postId,
    postSlug,
    roomId,
}: Notification) {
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
        case 'SPEAKING_EARNED':
            return '/speaking';
        case 'ROOM_INVITATION':
            return '/rooms';
        case 'STUDY_REMINDER':
            return `/rooms/${roomId}`;
        case 'PACKAGE_PUBLISHED':
        case 'PACKAGE_RETURNED':
        case 'PACKAGE_RETRACTED':
            return `/my/packages/${packageId}`;
        case 'DECK_PUBLISHED':
        case 'DECK_RETURNED':
        case 'DECK_ARCHIVED':
            return `/decks/${deckId}`;
        default:
            return `/my/tests/${testId}`;
    }
}

/** The bell of the sidebar, beside the account menu. */
export function NotificationBell() {
    const t = useTranslations('notifications');
    const unread = useUnread();
    const { isMobile } = useSidebar();
    const [open, setOpen] = useState(false);
    return (
        <Popover
            open={open}
            onOpenChange={setOpen}
            // On a phone it lies over the open menu, which would keep the scrolling to itself.
            modal={isMobile}
        >
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    className="hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent relative size-12 rounded-full p-0 group-data-[collapsible=icon]:h-10"
                    aria-label={
                        unread
                            ? t('titleUnread', { count: unread })
                            : t('title')
                    }
                >
                    <Bell className="size-5" />
                    {unread > 0 && (
                        <span className="bg-primary text-primary-foreground ring-sidebar absolute top-1 right-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-extrabold tabular-nums ring-2 group-data-[collapsible=icon]:top-0">
                            {unread > 99 ? '99+' : unread}
                        </span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent
                side={isMobile ? 'top' : 'right'}
                align="end"
                sideOffset={isMobile ? 8 : 20}
                collisionPadding={12}
                aria-label={t('title')}
                className="flex max-h-[min(32rem,var(--radix-popover-content-available-height))] w-[min(25rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl p-0 shadow-lg"
            >
                <News onLeave={() => setOpen(false)} />
            </PopoverContent>
        </Popover>
    );
}

/** Mounted while it is open, so each opening reads the list again. */
function News({ onLeave }: { onLeave: () => void }) {
    const t = useTranslations('notifications');
    const message = useErrorMessage();
    const unread = useUnread();
    const list = useNotifications();
    const read = useMarkRead();
    const format = useFormatter();
    const now = useNow({ updateInterval: 60_000 });
    const dayOf = (time: string | Date) =>
        format.dateTime(new Date(time), { dateStyle: 'short' });
    const today = dayOf(now);
    const isToday = ({ occurredAt }: Notification) =>
        dayOf(occurredAt) === today;
    const groups = [
        ['today', list.data?.filter(isToday)],
        ['earlier', list.data?.filter((one) => !isToday(one))],
    ] as const;
    return (
        <>
            <header className="flex min-h-14 items-center justify-between gap-3 border-b py-2 pr-2 pl-5">
                <h2 className="text-xl">{t('title')}</h2>
                {unread > 0 && (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-brand-text px-3"
                        disabled={read.isPending}
                        onClick={() => read.mutate(undefined)}
                    >
                        <CheckCheck />
                        {t('readAll')}
                    </Button>
                )}
            </header>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-2 pb-2">
                {read.error && <FormError>{message(read.error)}</FormError>}
                {groups.map(
                    ([name, some]) =>
                        !!some?.length && (
                            <section
                                key={name}
                                aria-labelledby={`news-${name}`}
                            >
                                <h3
                                    id={`news-${name}`}
                                    className="bg-popover text-muted-foreground sticky top-0 z-10 px-3 pt-3 pb-1 font-sans text-xs font-bold"
                                >
                                    {t(name)}
                                </h3>
                                <ul>
                                    {some.map((one) => (
                                        <Row
                                            key={one.id}
                                            notification={one}
                                            now={now}
                                            onOpen={() => {
                                                if (!one.read)
                                                    read.mutate(one.id);
                                                onLeave();
                                            }}
                                        />
                                    ))}
                                </ul>
                            </section>
                        ),
                )}
                {list.data?.length === 0 && (
                    <div className="grid justify-items-center gap-3 px-6 py-8 text-center">
                        <Image
                            src="/bu-writing.svg"
                            width={96}
                            height={96}
                            alt=""
                        />
                        <p className="text-muted-foreground font-semibold text-pretty">
                            {t('empty')}
                        </p>
                    </div>
                )}
                {list.isPending && (
                    <div aria-busy className="grid gap-2 p-2 pt-4">
                        <span className="sr-only">{t('loading')}</span>
                        {[0, 1, 2].map((row) => (
                            <Skeleton key={row} className="h-14 rounded-2xl" />
                        ))}
                    </div>
                )}
                {list.error && (
                    <div className="px-3 pt-4">
                        <FormError>{message(list.error)}</FormError>
                    </div>
                )}
                {(list.error || list.hasNextPage) && (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-brand-text mt-1 w-full"
                        disabled={list.isFetching}
                        onClick={() =>
                            void (list.isFetchNextPageError || !list.error
                                ? list.fetchNextPage()
                                : list.refetch())
                        }
                    >
                        {t(list.error ? 'retry' : 'more')}
                    </Button>
                )}
            </div>
        </>
    );
}

/** One line of news, two at most, with what the reviewer wrote below. */
function Row({
    notification,
    now,
    onOpen,
}: {
    notification: Notification;
    now: Date;
    onOpen: () => void;
}) {
    const t = useTranslations('notifications');
    const text = useExamText();
    const format = useFormatter();
    const { setOpenMobile } = useSidebar();
    const { type, note, occurredAt, read } = notification;
    const { icon: Icon, tone } = kinds[type];
    const when = (value: string) => `${text.time(value)}, ${text.date(value)}`;
    const at = new Date(occurredAt);
    const old = now.getTime() - at.getTime() > 7 * 86_400_000;
    return (
        <li>
            <Link
                href={placeOf(notification)}
                className="hover:bg-accent focus-visible:ring-ring/50 relative flex gap-3 rounded-2xl px-3 py-2.5 transition-colors outline-none focus-visible:ring-[3px]"
                onClick={() => {
                    onOpen();
                    setOpenMobile(false);
                }}
            >
                <span
                    aria-hidden
                    className={cn(
                        'grid size-9 shrink-0 place-items-center rounded-full',
                        tone,
                    )}
                >
                    <Icon className="size-[1.125rem]" />
                </span>
                <span className="grid min-w-0 flex-1 content-start gap-0.5">
                    <span
                        className={cn(
                            'line-clamp-2 text-[0.9375rem] leading-snug break-words',
                            read ? 'text-muted-foreground' : 'font-bold',
                        )}
                    >
                        {t(`type.${type}`, {
                            title: notification.title ?? '',
                            count:
                                notification.itemCount ?? notification.amount,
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
                    <span className="text-muted-foreground flex min-w-0 gap-1.5 text-[0.8125rem]">
                        <time
                            dateTime={occurredAt}
                            title={when(occurredAt)}
                            className="shrink-0"
                        >
                            {old
                                ? text.date(occurredAt)
                                : format.relativeTime(at, now)}
                        </time>
                        {note && (
                            <span className="truncate" title={note}>
                                · {note}
                            </span>
                        )}
                    </span>
                </span>
                {!read && (
                    <span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full">
                        <span className="sr-only">{t('unread')}</span>
                    </span>
                )}
            </Link>
        </li>
    );
}
