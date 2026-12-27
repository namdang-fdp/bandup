'use client';

import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Bu } from '@/components/bu';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccount } from '@/lib/auth/use-account';
import {
    useAlerts,
    useMoney,
    useSystem,
    useWaiting,
} from '../hooks/use-admin-data';
import { daysOf } from '../utils/days';

const inReview = { status: 'IN_REVIEW' };

/** Everything that waits for the administrator, wherever it is. */
export function ToDo() {
    const t = useTranslations('admin.todo');
    const { permissions } = useAccount().session;
    const may = (permission: string) => permissions.includes(permission);
    const reviews = may('content:review');
    const blogs = may('blog:review');
    const alerts = useAlerts(0, 50);
    const system = useSystem();
    const money = useMoney(daysOf('month'), may('billing:manage'));
    const tests = useWaiting('tests', inReview, reviews);
    const flags = useWaiting('flags', {}, reviews);
    const decks = useWaiting('decks', {}, reviews);
    const deckFlags = useWaiting('deck-flags', {}, reviews);
    const packages = useWaiting('intake/packages', {}, reviews);
    const posts = useWaiting('blog/posts', inReview, blogs);
    const comments = useWaiting('blog/reports', {}, blogs);
    const rooms = useWaiting(
        'rooms/reports',
        { handled: false },
        may('room:moderate'),
    );
    const all = [
        {
            key: 'alerts',
            href: '/admin/alerts',
            query: alerts,
            count: alerts.data?.data.filter(({ closedAt }) => !closedAt).length,
        },
        {
            key: 'payments',
            href: '/admin/orders',
            query: money,
            count: money.data?.problems,
        },
        {
            key: 'jobs',
            href: '/admin/system',
            query: system,
            count: system.data?.jobs.failed,
        },
        { key: 'tests', href: '/admin/tests', query: tests, count: tests.data },
        {
            key: 'packages',
            href: '/admin/intake',
            query: packages,
            count: packages.data,
        },
        { key: 'decks', href: '/admin/decks', query: decks, count: decks.data },
        { key: 'posts', href: '/admin/blog', query: posts, count: posts.data },
        {
            key: 'flags',
            href: '/admin/tests/flags',
            query: flags,
            count: flags.data,
        },
        {
            key: 'deckFlags',
            href: '/admin/decks/flags',
            query: deckFlags,
            count: deckFlags.data,
        },
        {
            key: 'comments',
            href: '/admin/blog/reports',
            query: comments,
            count: comments.data,
        },
        { key: 'rooms', href: '/admin/rooms', query: rooms, count: rooms.data },
    ] as const;
    const waiting = all.filter(({ count }) => count);
    const loading = all.some(({ query }) => query.isLoading);
    const failed = all.some(({ query }) => query.isError);
    return (
        <Card className="enter bg-brand gap-4 border-transparent p-5 md:p-6 @3xl:col-span-2">
            <h2 className="text-xl">{t('title')}</h2>
            {loading && !waiting.length ? (
                <Skeleton aria-busy className="bg-card/60 h-32 rounded-2xl" />
            ) : waiting.length ? (
                <ul className="-mx-2 grid">
                    {waiting.map(({ key, href, count }) => (
                        <li key={key}>
                            <Link
                                href={href}
                                className="hover:bg-card/70 focus-visible:ring-ring/50 group flex min-h-11 items-center gap-3 rounded-2xl px-2 py-1.5 outline-none focus-visible:ring-[3px]"
                            >
                                <strong className="font-heading min-w-8 text-2xl leading-none">
                                    {count}{' '}
                                </strong>
                                <span className="min-w-0 flex-1 font-semibold">
                                    {t(key)}
                                </span>
                                <ArrowRight
                                    aria-hidden
                                    className="text-brand-text size-5 transition-transform group-hover:translate-x-1 motion-reduce:transform-none"
                                />
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                !failed && (
                    <>
                        <p className="text-lg font-semibold">{t('none')}</p>
                        <Bu className="mt-auto ml-auto size-24" />
                    </>
                )
            )}
            {failed && (
                <p role="alert" className="text-sm font-semibold">
                    {t('failed')}
                </p>
            )}
        </Card>
    );
}
